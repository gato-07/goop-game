export interface UserProfile {
  username: string;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
}

export interface CachedProfile {
  username: string;
  bestScore: number;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
  updatedAt: string;
}

export interface SessionResult {
  ok: boolean;
  authenticated: boolean;
  user: UserProfile | null;
  error?: string;
}

export interface AuthResult {
  ok: boolean;
  user: UserProfile | null;
  error?: string;
}

export interface LeaderboardResult {
  ok: boolean;
  entries: LeaderboardEntry[];
  error?: string;
}

export interface SubmitScoreResult {
  ok: boolean;
  updated: boolean;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
  rank: number | null;
  error?: string;
}

const CACHE_KEY = 'goop_cached_profile_v1';

export function readCachedProfile(): CachedProfile | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.username !== 'string' || !obj.username.trim()) return null;
    const bestScore =
      typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore) && obj.bestScore >= 0
        ? Math.floor(obj.bestScore)
        : 0;
    return { username: obj.username.trim(), bestScore };
  } catch {
    return null;
  }
}

export function writeCachedProfile(profile: CachedProfile): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const safe: CachedProfile = {
      username: profile.username.trim(),
      bestScore: Math.max(0, Math.floor(profile.bestScore || 0)),
    };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearCachedProfile(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function fetchJson(
  url: string,
  init: RequestInit = {},
): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      signal: controller.signal,
    });
    let data: Record<string, unknown> | null = null;
    try {
      const parsed = (await response.json()) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      data = null;
    }
    return { status: response.status, data };
  } finally {
    clearTimeout(timeoutId);
  }
}

function parseUserProfile(raw: unknown): UserProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.username !== 'string' || !obj.username) return null;
  return {
    username: obj.username,
    bestScore: Number(obj.bestScore) || 0,
    bestArena: Number(obj.bestArena) || 1,
    bestOutcome: typeof obj.bestOutcome === 'string' ? obj.bestOutcome : 'none',
  };
}

export async function fetchSession(): Promise<SessionResult> {
  try {
    const { status, data } = await fetchJson('/api/auth', { method: 'GET' });
    if (status >= 200 && status < 300 && data && data.ok === true) {
      const user = parseUserProfile(data.user);
      const authenticated = Boolean(data.authenticated && user);
      if (authenticated && user) {
        writeCachedProfile({ username: user.username, bestScore: user.bestScore });
      }
      return { ok: true, authenticated, user: authenticated ? user : null };
    }
    return {
      ok: false,
      authenticated: false,
      user: null,
      error: typeof data?.error === 'string' ? data.error : 'Servidor no disponible.',
    };
  } catch {
    return {
      ok: false,
      authenticated: false,
      user: null,
      error: 'Sin conexión con el servidor.',
    };
  }
}

export async function registerAccount(username: string, password: string): Promise<AuthResult> {
  try {
    const { status, data } = await fetchJson('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register', username, password }),
    });
    if (status >= 200 && status < 300 && data && data.ok === true) {
      const user = parseUserProfile(data.user);
      if (user) {
        writeCachedProfile({ username: user.username, bestScore: user.bestScore });
        return { ok: true, user };
      }
    }
    return {
      ok: false,
      user: null,
      error: typeof data?.error === 'string' ? data.error : 'No se pudo crear la cuenta.',
    };
  } catch {
    return { ok: false, user: null, error: 'Sin conexión con el servidor.' };
  }
}

export async function loginAccount(username: string, password: string): Promise<AuthResult> {
  try {
    const { status, data } = await fetchJson('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username, password }),
    });
    if (status >= 200 && status < 300 && data && data.ok === true) {
      const user = parseUserProfile(data.user);
      if (user) {
        writeCachedProfile({ username: user.username, bestScore: user.bestScore });
        return { ok: true, user };
      }
    }
    return {
      ok: false,
      user: null,
      error: typeof data?.error === 'string' ? data.error : 'No se pudo iniciar sesión.',
    };
  } catch {
    return { ok: false, user: null, error: 'Sin conexión con el servidor.' };
  }
}

export async function logoutAccount(): Promise<boolean> {
  clearCachedProfile();
  try {
    const { status } = await fetchJson('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

export async function fetchLeaderboard(limit = 50): Promise<LeaderboardResult> {
  const safeLimit = Math.max(1, Math.min(50, Number.isFinite(limit) ? Math.floor(limit) : 50));
  try {
    const { status, data } = await fetchJson(`/api/scores?limit=${safeLimit}`, { method: 'GET' });
    if (status >= 200 && status < 300 && data && data.ok === true && Array.isArray(data.entries)) {
      const entries: LeaderboardEntry[] = data.entries.map((item, idx) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          rank: typeof obj.rank === 'number' && obj.rank > 0 ? obj.rank : idx + 1,
          username: typeof obj.username === 'string' ? obj.username : '?',
          bestScore: Number(obj.bestScore) || 0,
          bestArena: Number(obj.bestArena) || 1,
          bestOutcome: typeof obj.bestOutcome === 'string' ? obj.bestOutcome : 'gameover',
          updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
        };
      });
      return { ok: true, entries };
    }
    return {
      ok: false,
      entries: [],
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'No se pudo cargar la tabla de puntajes.',
    };
  } catch {
    return {
      ok: false,
      entries: [],
      error: 'Sin conexión con el servidor de puntajes.',
    };
  }
}

export async function submitBestScore(input: {
  score: number;
  arena: number;
  outcome: 'gameover' | 'victory';
}): Promise<SubmitScoreResult> {
  try {
    const { status, data } = await fetchJson('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        score: Math.max(0, Math.floor(input.score)),
        arena: Math.max(1, Math.min(999, Math.floor(input.arena))),
        outcome: input.outcome,
      }),
    });
    if (status >= 200 && status < 300 && data && data.ok === true) {
      const bestScore = Number(data.bestScore) || 0;
      const cached = readCachedProfile();
      if (cached) {
        writeCachedProfile({ username: cached.username, bestScore: Math.max(cached.bestScore, bestScore) });
      }
      return {
        ok: true,
        updated: Boolean(data.updated),
        bestScore,
        bestArena: Number(data.bestArena) || 1,
        bestOutcome: typeof data.bestOutcome === 'string' ? data.bestOutcome : input.outcome,
        rank: typeof data.rank === 'number' ? data.rank : null,
      };
    }
    return {
      ok: false,
      updated: false,
      bestScore: 0,
      bestArena: input.arena,
      bestOutcome: input.outcome,
      rank: null,
      error: typeof data?.error === 'string' ? data.error : 'No se pudo guardar el puntaje.',
    };
  } catch {
    return {
      ok: false,
      updated: false,
      bestScore: 0,
      bestArena: input.arena,
      bestOutcome: input.outcome,
      rank: null,
      error: 'Sin conexión para guardar el puntaje.',
    };
  }
}
