import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as authPost } from '../auth.js';
import { POST as runsPost } from '../runs.js';
import { GET as scoresGet, POST as scoresPost } from '../scores.js';
import { SESSION_COOKIE_NAME, createSessionToken } from '../_lib/crypto.js';
import { getClientIp } from '../_lib/http.js';
import { resetRateLimitsForTest } from '../_lib/rateLimit.js';
import { createRunToken, resetConsumedRunsForTest } from '../_lib/runToken.js';
import { MIN_ARENA_CLEAR_MS, computeArenaMaxCap } from '../_lib/scoreVerifier.js';
import type { RunTelemetry } from '../_lib/scoreVerifier.js';

const TEST_URL = 'https://script.example.invalid/macros/s/SECRET_DEPLOYMENT/exec';
const TEST_APPS_SECRET = 'apps-secret-value-never-leak-9999';
const TEST_SESSION_SECRET = 'session-secret-value-never-leak-8888';

const BASE_TELEMETRY: RunTelemetry = {
  enemiesKilled: 8,
  bossesKilled: 0,
  orbsCollected: 4,
  remainingHp: 200,
  maxCombo: 3,
  durationMs: MIN_ARENA_CLEAR_MS + 1000,
};

function makeCookie(username: string, usernameKey: string): string {
  const sessionToken = createSessionToken(username, usernameKey, TEST_SESSION_SECRET);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`;
}

async function startRunFor(cookie: string, ip = '203.0.113.10'): Promise<{
  runId: string;
  runToken: string;
}> {
  const res = await runsPost(
    new Request('https://goop.vercel.app/api/runs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-forwarded-for': ip,
      },
      body: JSON.stringify({ action: 'start' }),
    }),
  );
  expect(res.status).toBe(200);
  const data = (await res.json()) as { runId: string; runToken: string };
  return data;
}

describe('API security & anti-tamper hardening', () => {
  const originalEnv = { ...process.env };
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T20:00:00.000Z'));
    process.env.APPS_SCRIPT_WEBAPP_URL = TEST_URL;
    process.env.APPS_SCRIPT_SECRET = TEST_APPS_SECRET;
    process.env.SESSION_SECRET = TEST_SESSION_SECRET;
    resetRateLimitsForTest();
    resetConsumedRunsForTest();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('includes security headers on API responses including GET /api/scores', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, entries: [] }), { status: 200 }),
    );
    const getRes = await scoresGet(new Request('https://goop.vercel.app/api/scores'));
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(getRes.headers.get('x-frame-options')).toBe('DENY');
    expect(getRes.headers.get('referrer-policy')).toBe('same-origin');
    expect(getRes.headers.get('cache-control')).toBe('public, s-maxage=10, stale-while-revalidate=30');

    const unauthRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(unauthRes.headers.get('x-frame-options')).toBe('DENY');
    expect(unauthRes.headers.get('referrer-policy')).toBe('same-origin');
  });

  it('rejects missing, tampered, and cross-user runTokens with 403', async () => {
    const aliceCookie = makeCookie('Alice', 'alice');
    const bobCookie = makeCookie('Bob', 'bob');
    const aliceRun = await startRunFor(aliceCookie);
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);

    // Missing runToken -> 403
    const missingRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: aliceCookie },
        body: JSON.stringify({
          score: 500,
          arena: 1,
          outcome: 'gameover',
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(missingRes.status).toBe(403);

    // Tampered payload -> 403
    const [, sig] = aliceRun.runToken.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({
        rid: aliceRun.runId,
        k: 'alice',
        seed: 1,
        st: Date.now() - 60_000,
        cp: Date.now() - 60_000,
        ac: 3,
        maxCap: 999999,
        exp: Date.now() + 60_000,
      }),
      'utf8',
    ).toString('base64url');
    const tamperedPayloadRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: aliceCookie },
        body: JSON.stringify({
          score: 500,
          arena: 1,
          outcome: 'gameover',
          runToken: `${forgedPayload}.${sig}`,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(tamperedPayloadRes.status).toBe(403);

    // Tampered signature -> 403
    const [payload] = aliceRun.runToken.split('.');
    const flippedSig = `${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`;
    const tamperedSigRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: aliceCookie },
        body: JSON.stringify({
          score: 500,
          arena: 1,
          outcome: 'gameover',
          runToken: `${payload}.${flippedSig}`,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(tamperedSigRes.status).toBe(403);

    // Cross-user token -> 403
    const crossUserRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bobCookie },
        body: JSON.stringify({
          score: 500,
          arena: 1,
          outcome: 'gameover',
          runToken: aliceRun.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(crossUserRes.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects inflated forged scores on arena 1 with 422 even with maxed telemetry', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);

    const arena1Cap = computeArenaMaxCap(1);
    const res = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 999999,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: {
            enemiesKilled: arena1Cap.maxEnemies,
            bossesKilled: 0,
            orbsCollected: arena1Cap.maxOrbs,
            remainingHp: 1500,
            maxCombo: 50,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(res.status).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects arena skipping on checkpoint and final submission with 422', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);

    // Checkpoint arena 3 directly from 0 -> 422
    const skipCheckpointRes = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          action: 'checkpoint',
          runToken: run.runToken,
          clearedArena: 3,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(skipCheckpointRes.status).toBe(422);

    // Submit arena 5 with ac === 0 -> 422
    const skipSubmitRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 1000,
          arena: 5,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(skipSubmitRes.status).toBe(422);

    // Victory on arena 1 -> 422
    const fakeVictoryRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 1000,
          arena: 1,
          outcome: 'victory',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(fakeVictoryRes.status).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects speed-hack instant checkpoint and instant non-zero score submission with 422', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);

    // Advance only 500ms (< MIN_RUN_DURATION_MS & MIN_ARENA_CLEAR_MS)
    vi.advanceTimersByTime(500);

    const fastCheckpoint = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          action: 'checkpoint',
          runToken: run.runToken,
          clearedArena: 1,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(fastCheckpoint.status).toBe(422);

    const fastSubmit = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 500,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(fastSubmit.status).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('prevents token replay on second submit with 409 and maps upstream run_already_submitted to 409', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          updated: true,
          bestScore: 900,
          bestArena: 1,
          bestOutcome: 'gameover',
          rank: 2,
        }),
        { status: 200 },
      ),
    );

    const first = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 900,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(first.status).toBe(200);

    const replay = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 900,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(replay.status).toBe(409);

    // Distinct runToken rejected by upstream with run_already_submitted -> 409
    const freshToken = createRunToken(
      {
        rid: '0123456789abcdef0123456789abcdef',
        k: 'caski',
        seed: 42,
        st: Date.now() - 10_000,
        cp: Date.now() - 10_000,
        ac: 0,
        maxCap: 0,
        exp: Date.now() + 60_000,
      },
      TEST_SESSION_SECRET,
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: 'run_already_submitted' }), { status: 200 }),
    );
    const upstreamReplay = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 900,
          arena: 1,
          outcome: 'gameover',
          runToken: freshToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(upstreamReplay.status).toBe(409);
  });

  it('rejects cross-site CSRF requests via Origin, Referer, and Sec-Fetch-Site with 403', async () => {
    const cookie = makeCookie('Caski', 'caski');

    const badOrigin = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          Origin: 'https://evil.example',
          Host: 'goop.vercel.app',
        },
        body: JSON.stringify({ action: 'start' }),
      }),
    );
    expect(badOrigin.status).toBe(403);

    const badReferer = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          Referer: 'https://evil.example/attack',
          Host: 'goop.vercel.app',
        },
        body: JSON.stringify({ action: 'noop' }),
      }),
    );
    expect(badReferer.status).toBe(403);

    const badSecFetch = await authPost(
      new Request('https://goop.vercel.app/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Sec-Fetch-Site': 'cross-site',
          Host: 'goop.vercel.app',
        },
        body: JSON.stringify({ action: 'logout' }),
      }),
    );
    expect(badSecFetch.status).toBe(403);
  });

  it('rejects oversized payloads (> 16384 bytes) and wrong Content-Type with 400', async () => {
    const cookie = makeCookie('Caski', 'caski');

    const wrongContentType = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          Cookie: cookie,
        },
        body: JSON.stringify({ action: 'start' }),
      }),
    );
    expect(wrongContentType.status).toBe(400);

    const oversizedBody = JSON.stringify({ action: 'start', pad: 'x'.repeat(17000) });
    const oversizedRes = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
        },
        body: oversizedBody,
      }),
    );
    expect(oversizedRes.status).toBe(400);

    const oversizedHeaderRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': '20000',
          Cookie: cookie,
        },
        body: JSON.stringify({ score: 0, arena: 1, outcome: 'gameover' }),
      }),
    );
    expect(oversizedHeaderRes.status).toBe(400);
  });

  it('enforces rate limiting with 429 and Retry-After header across endpoints', async () => {
    const cookie = makeCookie('Caski', 'caski');

    // /api/scores limit is 15 per 60s
    for (let i = 0; i < 15; i++) {
      const res = await scoresPost(
        new Request('https://goop.vercel.app/api/scores', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookie,
            'x-forwarded-for': '198.51.100.5',
          },
          body: JSON.stringify({ score: 0, arena: 1, outcome: 'gameover', telemetry: BASE_TELEMETRY }),
        }),
      );
      expect(res.status).toBe(403); // missing runToken, not yet rate limited
    }

    const limitedScoreRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'x-forwarded-for': '198.51.100.5',
        },
        body: JSON.stringify({ score: 0, arena: 1, outcome: 'gameover', telemetry: BASE_TELEMETRY }),
      }),
    );
    expect(limitedScoreRes.status).toBe(429);
    expect(Number(limitedScoreRes.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);

    // /api/auth limit is 12 per 60s on login/register
    for (let i = 0; i < 12; i++) {
      const res = await authPost(
        new Request('https://goop.vercel.app/api/auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '198.51.100.7',
          },
          body: JSON.stringify({ action: 'login', username: 'ab', password: 'pw' }),
        }),
      );
      expect(res.status).toBe(400);
    }

    const limitedAuthRes = await authPost(
      new Request('https://goop.vercel.app/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '198.51.100.7',
        },
        body: JSON.stringify({ action: 'login', username: 'ab', password: 'pw' }),
      }),
    );
    expect(limitedAuthRes.status).toBe(429);
    expect(Number(limitedAuthRes.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });

  it('rejects spoofed Content-Type parameter containing application/json with 400', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const spoofedRes = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain; x=application/json',
          Cookie: cookie,
        },
        body: JSON.stringify({ action: 'start' }),
      }),
    );
    expect(spoofedRes.status).toBe(400);
  });

  it('rejects scheme-mismatch Origin and Referer CSRF requests with 403', async () => {
    const cookie = makeCookie('Caski', 'caski');

    const badOriginScheme = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          Origin: 'http://goop.vercel.app',
          Host: 'goop.vercel.app',
        },
        body: JSON.stringify({ action: 'start' }),
      }),
    );
    expect(badOriginScheme.status).toBe(403);

    const badRefererScheme = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          Referer: 'http://goop.vercel.app/play',
          Host: 'goop.vercel.app',
        },
        body: JSON.stringify({ score: 0, arena: 1, outcome: 'gameover', telemetry: BASE_TELEMETRY }),
      }),
    );
    expect(badRefererScheme.status).toBe(403);
  });

  it('prioritizes x-vercel-forwarded-for over spoofable IP headers', async () => {
    const reqWithVercel = new Request('https://goop.vercel.app/api/scores', {
      headers: {
        'x-vercel-forwarded-for': '203.0.113.99, 10.0.0.1',
        'x-forwarded-for': '198.51.100.1',
        'x-real-ip': '198.51.100.2',
      },
    });
    expect(getClientIp(reqWithVercel)).toBe('203.0.113.99');

    const cookie = makeCookie('Caski', 'caski');
    // Rotating x-forwarded-for must not bypass rate limit when x-vercel-forwarded-for is fixed
    for (let i = 0; i < 15; i++) {
      const res = await scoresPost(
        new Request('https://goop.vercel.app/api/scores', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookie,
            'x-vercel-forwarded-for': '203.0.113.99',
            'x-forwarded-for': `198.51.100.${i + 10}`,
          },
          body: JSON.stringify({ score: 0, arena: 1, outcome: 'gameover', telemetry: BASE_TELEMETRY }),
        }),
      );
      expect(res.status).toBe(403);
    }

    const throttled = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'x-vercel-forwarded-for': '203.0.113.99',
          'x-forwarded-for': '198.51.100.250',
        },
        body: JSON.stringify({ score: 0, arena: 1, outcome: 'gameover', telemetry: BASE_TELEMETRY }),
      }),
    );
    expect(throttled.status).toBe(429);
  });

  it('tightens telemetry score cap based on maxCombo and enforces 12s minimum arena clear', async () => {
    expect(MIN_ARENA_CLEAR_MS).toBe(12000);
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);

    // 7000ms (< 12000ms) must be rejected on checkpoint
    vi.advanceTimersByTime(7000);
    const tooFastCheckpoint = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          action: 'checkpoint',
          runToken: run.runToken,
          clearedArena: 1,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(tooFastCheckpoint.status).toBe(422);

    // Advance past MIN_ARENA_CLEAR_MS
    vi.advanceTimersByTime(6000);

    // Arena 1: 8 * 476 * 1.0 + 200 + 850 = 4858 * 1.15 = 5587 cap when maxCombo === 0
    const lowComboRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 7000,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: { ...BASE_TELEMETRY, maxCombo: 0 },
        }),
      }),
    );
    expect(lowComboRes.status).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();

    // Same score with maxCombo === 16 (3.0x multiplier) succeeds
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          updated: true,
          bestScore: 7000,
          bestArena: 1,
          bestOutcome: 'gameover',
          rank: 1,
        }),
        { status: 200 },
      ),
    );
    const highComboRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 7000,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: { ...BASE_TELEMETRY, maxCombo: 16 },
        }),
      }),
    );
    expect(highComboRes.status).toBe(200);
  });

  it('releases consumed runId on transient 502 errors so legitimate retries succeed with 200', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);

    // First attempt: upstream returns transient non-replay failure -> 502
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: 'upstream_unavailable' }), { status: 200 }),
    );
    const transientFail = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 900,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(transientFail.status).toBe(502);

    // Second attempt: upstream throws network error -> 502
    fetchMock.mockRejectedValueOnce(new Error('network reset'));
    const networkFail = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 900,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(networkFail.status).toBe(502);

    // Third attempt: upstream recovers -> 200
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          updated: true,
          bestScore: 900,
          bestArena: 1,
          bestOutcome: 'gameover',
          rank: 1,
        }),
        { status: 200 },
      ),
    );
    const retryOk = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 900,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: BASE_TELEMETRY,
        }),
      }),
    );
    expect(retryOk.status).toBe(200);
  });

  it('throttles login attempts per username with 429 and Retry-After across rotating IPs', async () => {
    fetchMock.mockImplementation(async () => {
      return new Response(JSON.stringify({ ok: true, user: null }), { status: 200 });
    });

    for (let i = 0; i < 8; i++) {
      const res = await authPost(
        new Request('https://goop.vercel.app/api/auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-vercel-forwarded-for': `203.0.113.${i + 1}`,
          },
          body: JSON.stringify({
            action: 'login',
            username: i % 2 === 0 ? 'Caski' : 'caski',
            password: 'wrong-password',
          }),
        }),
      );
      expect(res.status).toBe(401);
    }

    const limitedUserRes = await authPost(
      new Request('https://goop.vercel.app/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-vercel-forwarded-for': '203.0.113.200',
        },
        body: JSON.stringify({
          action: 'login',
          username: 'CASKI',
          password: 'wrong-password',
        }),
      }),
    );
    expect(limitedUserRes.status).toBe(429);
    expect(Number(limitedUserRes.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });

  it('allows one optional Red Boss Orb kill but rejects inconsistent and inflated boss telemetry', async () => {
    const cookie = makeCookie('Caski', 'caski');
    const run = await startRunFor(cookie);
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);

    const impossibleBossCountRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 0,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: {
            enemiesKilled: 1,
            bossesKilled: 2,
            orbsCollected: 0,
            remainingHp: 200,
            maxCombo: 0,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(impossibleBossCountRes.status).toBe(400);

    const doubleCountedBossScoreRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 11000,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: {
            enemiesKilled: 2,
            bossesKilled: 1,
            orbsCollected: 0,
            remainingHp: 0,
            maxCombo: 5000,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(doubleCountedBossScoreRes.status).toBe(422);

    const tooManyBossesRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 3500,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: {
            enemiesKilled: 9,
            bossesKilled: 2,
            orbsCollected: 10,
            remainingHp: 200,
            maxCombo: 4,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(tooManyBossesRes.status).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          updated: true,
          bestScore: 3500,
          bestArena: 1,
          bestOutcome: 'gameover',
          rank: 1,
        }),
        { status: 200 },
      ),
    );
    const validOptionalBossRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          score: 3500,
          arena: 1,
          outcome: 'gameover',
          runToken: run.runToken,
          telemetry: {
            enemiesKilled: 9,
            bossesKilled: 1,
            orbsCollected: 10,
            remainingHp: 200,
            maxCombo: 4,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(validOptionalBossRes.status).toBe(200);
  });
});
