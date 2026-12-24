import type { RunOutcome } from './validation.js';

export interface SheetUserRecord {
  username: string;
  usernameKey: string;
  passwordHash: string;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
  createdAt: string;
  updatedAt: string;
}

export interface SheetLeaderboardEntry {
  rank: number;
  username: string;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
  updatedAt: string;
}

export interface SheetCreateUserResponse {
  ok: boolean;
  error?: string;
  user?: {
    username: string;
    bestScore: number;
    bestArena: number;
    bestOutcome: string;
  };
}

export interface SheetSubmitBestResponse {
  ok: boolean;
  error?: string;
  updated?: boolean;
  bestScore?: number;
  bestArena?: number;
  bestOutcome?: string;
  rank?: number | null;
}

interface SheetGetUserResponse {
  ok: boolean;
  error?: string;
  user?: SheetUserRecord | null;
}

interface SheetListResponse {
  ok: boolean;
  error?: string;
  entries?: SheetLeaderboardEntry[];
}

export async function callAppsScript<T>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const url = process.env.APPS_SCRIPT_WEBAPP_URL?.trim();
  const secret = process.env.APPS_SCRIPT_SECRET?.trim();
  if (!url || !secret) {
    throw new Error('Leaderboard backend is not configured');
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      secret,
      action,
      ...payload,
    }),
    redirect: 'follow',
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error('Upstream leaderboard error');
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new Error('Invalid upstream leaderboard response');
  }
}

export async function fetchUserByKey(usernameKey: string): Promise<SheetUserRecord | null> {
  const res = await callAppsScript<SheetGetUserResponse>('getUser', { usernameKey });
  if (!res.ok) {
    throw new Error('Upstream user lookup failed');
  }
  return res.user ?? null;
}

export async function createSheetUser(input: {
  username: string;
  usernameKey: string;
  passwordHash: string;
}): Promise<SheetCreateUserResponse> {
  return callAppsScript<SheetCreateUserResponse>('createUser', input);
}

export async function submitSheetBestScore(input: {
  usernameKey: string;
  score: number;
  arena: number;
  outcome: RunOutcome;
  runId?: string;
}): Promise<SheetSubmitBestResponse> {
  const payload: Record<string, unknown> = {
    usernameKey: input.usernameKey,
    score: input.score,
    arena: input.arena,
    outcome: input.outcome,
  };
  if (input.runId) {
    payload.runId = input.runId;
  }
  return callAppsScript<SheetSubmitBestResponse>('submitBest', payload);
}

export async function fetchLeaderboard(limit: number): Promise<SheetLeaderboardEntry[]> {
  const res = await callAppsScript<SheetListResponse>('list', { limit });
  if (!res.ok) {
    throw new Error('Upstream leaderboard fetch failed');
  }
  return Array.isArray(res.entries) ? res.entries : [];
}
