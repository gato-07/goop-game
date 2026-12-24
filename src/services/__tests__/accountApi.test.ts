import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkpointVerifiedArena,
  fetchSession,
  readCachedProfile,
  startVerifiedRun,
  submitBestScore,
  writeCachedProfile,
  type RunTelemetryPayload,
} from '../accountApi';

function createMockResponse(status: number, body: unknown): Response {
  return {
    status,
    json: vi.fn(async () => body),
  } as unknown as Response;
}

function createRejectedJsonResponse(status: number): Response {
  return {
    status,
    json: vi.fn(async () => {
      throw new SyntaxError('Unexpected end of JSON input');
    }),
  } as unknown as Response;
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length(): number {
      return store.size;
    },
    clear(): void {
      store.clear();
    },
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    key(index: number): string | null {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    setItem(key: string, value: string): void {
      store.set(key, String(value));
    },
  };
}

function parseRequestBody(call: unknown[]): Record<string, unknown> {
  const init = call[1] as RequestInit | undefined;
  expect(typeof init?.body).toBe('string');
  return JSON.parse(init?.body as string) as Record<string, unknown>;
}

describe('accountApi verified runs', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', { localStorage: createMemoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('fetchSession', () => {
    it('updates cached profile when session is authenticated', async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, {
          ok: true,
          authenticated: true,
          user: {
            username: 'goopster',
            bestScore: 3200,
            bestArena: 4,
            bestOutcome: 'victory',
          },
        }),
      );

      const result = await fetchSession();

      expect(result).toEqual({
        ok: true,
        authenticated: true,
        user: {
          username: 'goopster',
          bestScore: 3200,
          bestArena: 4,
          bestOutcome: 'victory',
        },
      });
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 3200 });
    });

    it('clears cached profile when server confirms session is unauthenticated', async () => {
      writeCachedProfile({ username: 'goopster', bestScore: 1500 });
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, {
          ok: true,
          authenticated: false,
          user: null,
        }),
      );

      const result = await fetchSession();

      expect(result).toEqual({
        ok: true,
        authenticated: false,
        user: null,
      });
      expect(readCachedProfile()).toBeNull();
    });

    it('keeps cached profile on HTTP 500 error', async () => {
      writeCachedProfile({ username: 'goopster', bestScore: 1500 });
      fetchMock.mockResolvedValueOnce(
        createMockResponse(500, { ok: false, error: 'Error interno.' }),
      );

      const result = await fetchSession();

      expect(result).toEqual({
        ok: false,
        authenticated: false,
        user: null,
        error: 'Error interno.',
      });
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 1500 });
    });

    it('keeps cached profile on network failure', async () => {
      writeCachedProfile({ username: 'goopster', bestScore: 1500 });
      fetchMock.mockRejectedValueOnce(new Error('Network down'));

      const result = await fetchSession();

      expect(result).toEqual({
        ok: false,
        authenticated: false,
        user: null,
        error: 'Sin conexión con el servidor.',
      });
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 1500 });
    });
  });

  describe('startVerifiedRun', () => {
    it('posts action=start and returns run details on success', async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, {
          ok: true,
          runId: 'run-abc',
          runSeed: 123456,
          runToken: 'tok-start',
          startedAt: 1700000000000,
        }),
      );

      const result = await startVerifiedRun();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/runs');
      expect(init?.method).toBe('POST');
      expect(init?.credentials).toBe('same-origin');
      expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(parseRequestBody(fetchMock.mock.calls[0])).toEqual({ action: 'start' });

      expect(result).toEqual({
        ok: true,
        runId: 'run-abc',
        runSeed: 123456,
        runToken: 'tok-start',
        startedAt: 1700000000000,
      });
    });

    it('returns server error message on HTTP error', async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(401, { ok: false, error: 'Inicia sesión para jugar.' }),
      );

      const result = await startVerifiedRun();

      expect(result).toEqual({
        ok: false,
        runId: null,
        runSeed: null,
        runToken: null,
        startedAt: null,
        error: 'Inicia sesión para jugar.',
      });
    });

    it('returns fallback error on HTTP 500 with invalid JSON', async () => {
      fetchMock.mockResolvedValueOnce(createRejectedJsonResponse(500));

      const result = await startVerifiedRun();

      expect(result).toEqual({
        ok: false,
        runId: null,
        runSeed: null,
        runToken: null,
        startedAt: null,
        error: 'No se pudo iniciar la partida verificada.',
      });
    });

    it('returns ok=false when 200 payload is missing required fields', async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, { ok: true, runId: 'run-abc', runSeed: 42 }),
      );

      const result = await startVerifiedRun();

      expect(result.ok).toBe(false);
      expect(result.runToken).toBeNull();
      expect(result.error).toBe('No se pudo iniciar la partida verificada.');
    });

    it('returns offline error on network failure', async () => {
      fetchMock.mockRejectedValueOnce(new Error('Network down'));

      const result = await startVerifiedRun();

      expect(result).toEqual({
        ok: false,
        runId: null,
        runSeed: null,
        runToken: null,
        startedAt: null,
        error: 'Sin conexión para iniciar la partida.',
      });
    });
  });

  describe('checkpointVerifiedArena', () => {
    it('forwards action=checkpoint, runToken, clearedArena, and sanitized integer telemetry', async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, {
          ok: true,
          runToken: 'tok-arena-2',
          arenasCleared: 2,
        }),
      );

      const rawTelemetry: RunTelemetryPayload = {
        enemiesKilled: 14.9,
        bossesKilled: -3,
        orbsCollected: Number.NaN,
        remainingHp: Number.POSITIVE_INFINITY,
        maxCombo: -0,
        durationMs: 45123.7,
      };

      const result = await checkpointVerifiedArena({
        runToken: 'tok-arena-1',
        clearedArena: 2,
        telemetry: rawTelemetry,
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/runs');
      expect(init?.method).toBe('POST');
      expect(init?.credentials).toBe('same-origin');
      expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(parseRequestBody(fetchMock.mock.calls[0])).toEqual({
        action: 'checkpoint',
        runToken: 'tok-arena-1',
        clearedArena: 2,
        telemetry: {
          enemiesKilled: 14,
          bossesKilled: 0,
          orbsCollected: 0,
          remainingHp: 0,
          maxCombo: 0,
          durationMs: 45123,
        },
      });

      expect(result).toEqual({
        ok: true,
        runToken: 'tok-arena-2',
        arenasCleared: 2,
      });
    });

    it('returns server error on HTTP error', async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(422, { ok: false, error: 'Checkpoint inválido.' }),
      );

      const result = await checkpointVerifiedArena({
        runToken: 'tok-bad',
        clearedArena: 2,
        telemetry: {
          enemiesKilled: 5,
          bossesKilled: 0,
          orbsCollected: 3,
          remainingHp: 80,
          maxCombo: 2,
          durationMs: 12000,
        },
      });

      expect(result).toEqual({
        ok: false,
        runToken: null,
        arenasCleared: null,
        error: 'Checkpoint inválido.',
      });
    });

    it('returns fallback error on malformed 200 payload', async () => {
      fetchMock.mockResolvedValueOnce(createMockResponse(200, { ok: true, runToken: '' }));

      const result = await checkpointVerifiedArena({
        runToken: 'tok-1',
        clearedArena: 1,
        telemetry: {
          enemiesKilled: 1,
          bossesKilled: 0,
          orbsCollected: 0,
          remainingHp: 100,
          maxCombo: 1,
          durationMs: 5000,
        },
      });

      expect(result).toEqual({
        ok: false,
        runToken: null,
        arenasCleared: null,
        error: 'No se pudo registrar el progreso de la partida.',
      });
    });

    it('returns offline error on network failure', async () => {
      fetchMock.mockRejectedValueOnce(new Error('Offline'));

      const result = await checkpointVerifiedArena({
        runToken: 'tok-1',
        clearedArena: 1,
        telemetry: {
          enemiesKilled: 1,
          bossesKilled: 0,
          orbsCollected: 0,
          remainingHp: 100,
          maxCombo: 1,
          durationMs: 5000,
        },
      });

      expect(result).toEqual({
        ok: false,
        runToken: null,
        arenasCleared: null,
        error: 'Sin conexión para registrar el progreso.',
      });
    });
  });

  describe('submitBestScore', () => {
    it('forwards score, arena, outcome, runToken, sanitized telemetry and updates cached bestScore', async () => {
      writeCachedProfile({ username: 'goopster', bestScore: 1000 });
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, {
          ok: true,
          updated: true,
          bestScore: 2450,
          bestArena: 3,
          bestOutcome: 'victory',
          rank: 1,
        }),
      );

      const result = await submitBestScore({
        score: 2450.8,
        arena: 3.9,
        outcome: 'victory',
        runToken: 'tok-final',
        telemetry: {
          enemiesKilled: 30.6,
          bossesKilled: 1.2,
          orbsCollected: 55.9,
          remainingHp: -10,
          maxCombo: Number.NEGATIVE_INFINITY,
          durationMs: 90500.4,
        },
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/scores');
      expect(init?.method).toBe('POST');
      expect(init?.credentials).toBe('same-origin');
      expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(parseRequestBody(fetchMock.mock.calls[0])).toEqual({
        score: 2450,
        arena: 3,
        outcome: 'victory',
        runToken: 'tok-final',
        telemetry: {
          enemiesKilled: 30,
          bossesKilled: 1,
          orbsCollected: 55,
          remainingHp: 0,
          maxCombo: 0,
          durationMs: 90500,
        },
      });

      expect(result).toEqual({
        ok: true,
        updated: true,
        bestScore: 2450,
        bestArena: 3,
        bestOutcome: 'victory',
        rank: 1,
      });
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 2450 });
    });

    it('keeps existing higher cached bestScore on success', async () => {
      writeCachedProfile({ username: 'goopster', bestScore: 5000 });
      fetchMock.mockResolvedValueOnce(
        createMockResponse(200, {
          ok: true,
          updated: false,
          bestScore: 2000,
          bestArena: 2,
          bestOutcome: 'gameover',
          rank: 4,
        }),
      );

      const result = await submitBestScore({
        score: 2000,
        arena: 2,
        outcome: 'gameover',
        runToken: 'tok-low',
        telemetry: {
          enemiesKilled: 10,
          bossesKilled: 0,
          orbsCollected: 5,
          remainingHp: 0,
          maxCombo: 3,
          durationMs: 30000,
        },
      });

      expect(result.ok).toBe(true);
      expect(result.updated).toBe(false);
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 5000 });
    });

    it.each([
      { status: 409, body: { ok: false, error: 'Partida ya enviada.' }, expected: 'Partida ya enviada.' },
      { status: 422, body: { ok: false, error: 'Puntaje rechazado.' }, expected: 'Puntaje rechazado.' },
      { status: 500, body: { ok: false }, expected: 'No se pudo guardar el puntaje.' },
    ])('handles HTTP $status cleanly without mutating cached profile', async ({ status, body, expected }) => {
      writeCachedProfile({ username: 'goopster', bestScore: 1500 });
      fetchMock.mockResolvedValueOnce(createMockResponse(status, body));

      const result = await submitBestScore({
        score: 9999,
        arena: 4,
        outcome: 'victory',
        runToken: 'tok-err',
        telemetry: {
          enemiesKilled: 20,
          bossesKilled: 1,
          orbsCollected: 12,
          remainingHp: 50,
          maxCombo: 6,
          durationMs: 60000,
        },
      });

      expect(result).toEqual({
        ok: false,
        updated: false,
        bestScore: 0,
        bestArena: 4,
        bestOutcome: 'victory',
        rank: null,
        error: expected,
      });
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 1500 });
    });

    it('handles network failure cleanly without mutating cached profile', async () => {
      writeCachedProfile({ username: 'goopster', bestScore: 1500 });
      fetchMock.mockRejectedValueOnce(new Error('Network error'));

      const result = await submitBestScore({
        score: 2000,
        arena: 2,
        outcome: 'gameover',
        runToken: 'tok-net',
        telemetry: {
          enemiesKilled: 8,
          bossesKilled: 0,
          orbsCollected: 4,
          remainingHp: 0,
          maxCombo: 2,
          durationMs: 25000,
        },
      });

      expect(result).toEqual({
        ok: false,
        updated: false,
        bestScore: 0,
        bestArena: 2,
        bestOutcome: 'gameover',
        rank: null,
        error: 'Sin conexión para guardar el puntaje.',
      });
      expect(readCachedProfile()).toEqual({ username: 'goopster', bestScore: 1500 });
    });
  });
});
