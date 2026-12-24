import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as authGet, POST as authPost } from '../auth.js';
import { POST as runsPost } from '../runs.js';
import { GET as scoresGet, POST as scoresPost } from '../scores.js';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  hashPassword,
} from '../_lib/crypto.js';
import { resetRateLimitsForTest } from '../_lib/rateLimit.js';
import { resetConsumedRunsForTest } from '../_lib/runToken.js';
import { MIN_ARENA_CLEAR_MS } from '../_lib/scoreVerifier.js';

const TEST_URL = 'https://script.example.invalid/macros/s/SECRET_DEPLOYMENT/exec';
const TEST_APPS_SECRET = 'apps-secret-value-never-leak-9999';
const TEST_SESSION_SECRET = 'session-secret-value-never-leak-8888';

describe('Vercel API handlers (/api/auth & /api/scores)', () => {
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

  it('registers a user sending only salted scrypt hash to Apps Script and sets HttpOnly cookie', async () => {
    let forwardedBody: Record<string, unknown> | null = null;
    fetchMock.mockImplementationOnce(async (input, init) => {
      expect(String(input)).toBe(TEST_URL);
      forwardedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          user: { username: 'Caski', bestScore: 0, bestArena: 1, bestOutcome: 'none' },
        }),
        { status: 200 },
      );
    });

    const req = new Request('https://goop.vercel.app/api/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://goop.vercel.app',
        Host: 'goop.vercel.app',
      },
      body: JSON.stringify({ action: 'register', username: 'Caski', password: 'miPassword!' }),
    });

    const res = await authPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toEqual({
      ok: true,
      user: { username: 'Caski', bestScore: 0, bestArena: 1, bestOutcome: 'none' },
    });
    expect(res.headers.get('set-cookie')).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(res.headers.get('set-cookie')).toContain('HttpOnly');

    expect(forwardedBody).not.toBeNull();
    expect(forwardedBody!['secret']).toBe(TEST_APPS_SECRET);
    expect(forwardedBody!['action']).toBe('createUser');
    expect(String(forwardedBody!['passwordHash']).startsWith('scrypt$')).toBe(true);
    expect(String(forwardedBody!['passwordHash'])).not.toContain('miPassword!');
  });

  it('verifies login password, rejects wrong password with 401, and strips passwordHash on GET /api/auth', async () => {
    const storedHash = hashPassword('claveSegura');
    fetchMock.mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          ok: true,
          user: {
            username: 'Caski',
            usernameKey: 'caski',
            passwordHash: storedHash,
            bestScore: 1500,
            bestArena: 2,
            bestOutcome: 'gameover',
            createdAt: '2026-12-24T00:00:00.000Z',
            updatedAt: '2026-12-24T00:05:00.000Z',
          },
        }),
        { status: 200 },
      );
    });

    // Wrong password -> 401
    const badLogin = await authPost(
      new Request('https://goop.vercel.app/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: 'Caski', password: 'wrong' }),
      }),
    );
    expect(badLogin.status).toBe(401);

    // Valid password -> 200 without passwordHash
    const goodLogin = await authPost(
      new Request('https://goop.vercel.app/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: 'Caski', password: 'claveSegura' }),
      }),
    );
    expect(goodLogin.status).toBe(200);
    const loginText = await goodLogin.text();
    expect(loginText).not.toContain('passwordHash');
    expect(loginText).not.toContain(storedHash);

    // GET /api/auth with valid cookie
    const token = createSessionToken('Caski', 'caski', TEST_SESSION_SECRET);
    const getRes = await authGet(
      new Request('https://goop.vercel.app/api/auth', {
        method: 'GET',
        headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
      }),
    );
    expect(getRes.status).toBe(200);
    const getText = await getRes.text();
    expect(getText).not.toContain('passwordHash');
    expect(getText).not.toContain(TEST_APPS_SECRET);
    expect(JSON.parse(getText)).toEqual({
      ok: true,
      authenticated: true,
      user: { username: 'Caski', bestScore: 1500, bestArena: 2, bestOutcome: 'gameover' },
    });
  });

  it('strips extra fields on GET /api/scores and never leaks secrets on upstream failure', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          entries: [
            {
              rank: 1,
              username: 'Caski',
              bestScore: 3200,
              bestArena: 3,
              bestOutcome: 'victory',
              updatedAt: '2026-12-24T00:10:00.000Z',
              passwordHash: 'scrypt$must$notleak',
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const res = await scoresGet(new Request('https://goop.vercel.app/api/scores?limit=10'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, s-maxage=10, stale-while-revalidate=30');
    const text = await res.text();
    expect(text).not.toContain('passwordHash');
    expect(text).not.toContain('must$notleak');

    // Upstream error must not leak URL or secret
    fetchMock.mockRejectedValueOnce(new Error(`failed ${TEST_URL} with ${TEST_APPS_SECRET}`));
    const errRes = await scoresGet(new Request('https://goop.vercel.app/api/scores'));
    expect(errRes.status).toBe(502);
    const errText = await errRes.text();
    expect(errText).not.toContain(TEST_URL);
    expect(errText).not.toContain(TEST_APPS_SECRET);
    expect(errText).not.toContain(TEST_SESSION_SECRET);
  });

  it('requires valid session cookie on POST /api/scores and uses cookie usernameKey instead of body', async () => {
    // No cookie -> 401
    const unauth = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'attacker', score: 9999, arena: 3, outcome: 'victory' }),
      }),
    );
    expect(unauth.status).toBe(401);

    // Valid cookie -> full verified-run flow (start -> checkpoint 1 -> checkpoint 2 -> submitBest arena 3)
    const token = createSessionToken('Caski', 'caski', TEST_SESSION_SECRET);
    const authHeaders = {
      'Content-Type': 'application/json',
      Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    };

    const startRes = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'start' }),
      }),
    );
    expect(startRes.status).toBe(200);
    const startJson = (await startRes.json()) as {
      ok: boolean;
      runId: string;
      runSeed: number;
      runToken: string;
      startedAt: number;
    };
    expect(startJson.ok).toBe(true);
    expect(startJson.runId).toMatch(/^[0-9a-f]{32}$/);
    expect(startJson.runSeed).toBeGreaterThan(0);

    // Advance clock past Arena 1 clear minimum and checkpoint Arena 1
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);
    const cp1Res = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'checkpoint',
          runToken: startJson.runToken,
          clearedArena: 1,
          telemetry: {
            enemiesKilled: 10,
            bossesKilled: 0,
            orbsCollected: 5,
            remainingHp: 220,
            maxCombo: 4,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(cp1Res.status).toBe(200);
    const cp1Json = (await cp1Res.json()) as { ok: boolean; runToken: string; arenasCleared: number };
    expect(cp1Json.ok).toBe(true);
    expect(cp1Json.arenasCleared).toBe(1);

    // Advance clock past Arena 2 clear minimum and checkpoint Arena 2
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);
    const cp2Res = await runsPost(
      new Request('https://goop.vercel.app/api/runs', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'checkpoint',
          runToken: cp1Json.runToken,
          clearedArena: 2,
          telemetry: {
            enemiesKilled: 12,
            bossesKilled: 0,
            orbsCollected: 6,
            remainingHp: 200,
            maxCombo: 5,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(cp2Res.status).toBe(200);
    const cp2Json = (await cp2Res.json()) as { ok: boolean; runToken: string; arenasCleared: number };
    expect(cp2Json.ok).toBe(true);
    expect(cp2Json.arenasCleared).toBe(2);

    // Submit final Arena 3 victory using cookie usernameKey ('caski') ignoring body.username ('other')
    vi.advanceTimersByTime(MIN_ARENA_CLEAR_MS + 1000);
    let forwardedBody: Record<string, unknown> | null = null;
    fetchMock.mockImplementationOnce(async (_input, init) => {
      forwardedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          updated: true,
          bestScore: 2400,
          bestArena: 3,
          bestOutcome: 'victory',
          rank: 1,
        }),
        { status: 200 },
      );
    });

    const authRes = await scoresPost(
      new Request('https://goop.vercel.app/api/scores', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          username: 'other',
          score: 2400,
          arena: 3,
          outcome: 'victory',
          runToken: cp2Json.runToken,
          telemetry: {
            enemiesKilled: 15,
            bossesKilled: 1,
            orbsCollected: 8,
            remainingHp: 180,
            maxCombo: 6,
            durationMs: MIN_ARENA_CLEAR_MS + 1000,
          },
        }),
      }),
    );
    expect(authRes.status).toBe(200);
    expect(forwardedBody).not.toBeNull();
    expect(forwardedBody!['usernameKey']).toBe('caski');
    expect(forwardedBody!['action']).toBe('submitBest');
    expect(forwardedBody!['runId']).toBe(startJson.runId);
    expect(await authRes.json()).toEqual({
      ok: true,
      updated: true,
      bestScore: 2400,
      bestArena: 3,
      bestOutcome: 'victory',
      rank: 1,
    });
  });
});
