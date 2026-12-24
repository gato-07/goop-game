import { createHmac, timingSafeEqual } from 'node:crypto';
import { MAX_VALID_ARENA, MAX_VALID_SCORE } from './validation.js';

export interface RunTokenPayload {
  rid: string;
  k: string;
  seed: number;
  st: number;
  cp: number;
  ac: number;
  maxCap: number;
  exp: number;
}

export const RUN_TOKEN_TTL_MS = 4 * 60 * 60 * 1000;

const RUN_ID_PATTERN = /^[0-9a-f]{16,64}$/i;
const MAX_TOKEN_LENGTH = 2048;
const MAX_CONSUMED_RUNS = 5000;
const consumedRuns = new Map<string, number>();

function deriveRunTokenKey(sessionSecret: string): string {
  return createHmac('sha256', sessionSecret)
    .update('goop-run-token-key-v1')
    .digest('hex');
}

function signRunTokenData(data: string, sessionSecret: string): string {
  const key = deriveRunTokenKey(sessionSecret);
  return createHmac('sha256', key).update(data).digest('base64url');
}

export function createRunToken(payload: RunTokenPayload, sessionSecret: string): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signRunTokenData(encodedPayload, sessionSecret);
  return `${encodedPayload}.${signature}`;
}

export function verifyRunToken(
  token: string,
  sessionSecret: string,
  nowMs = Date.now(),
): RunTokenPayload | null {
  if (
    typeof token !== 'string' ||
    typeof sessionSecret !== 'string' ||
    !token ||
    !sessionSecret ||
    token.length > MAX_TOKEN_LENGTH
  ) {
    return null;
  }

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf('.') || dotIdx >= token.length - 1) {
    return null;
  }

  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signRunTokenData(encodedPayload, sessionSecret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as unknown;
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
      return null;
    }

    const obj = decoded as Record<string, unknown>;
    const rid = obj.rid;
    const k = obj.k;
    const seed = obj.seed;
    const st = obj.st;
    const cp = obj.cp;
    const ac = obj.ac;
    const maxCap = obj.maxCap;
    const exp = obj.exp;

    if (typeof rid !== 'string' || !RUN_ID_PATTERN.test(rid)) return null;
    if (typeof k !== 'string' || k.length === 0 || k.length > 64) return null;
    if (
      typeof seed !== 'number' ||
      !Number.isFinite(seed) ||
      !Number.isInteger(seed) ||
      seed < 0 ||
      seed > 0xffffffff
    ) {
      return null;
    }
    if (typeof st !== 'number' || !Number.isFinite(st) || !Number.isInteger(st) || st <= 0) {
      return null;
    }
    if (typeof cp !== 'number' || !Number.isFinite(cp) || !Number.isInteger(cp) || cp < st) {
      return null;
    }
    if (
      typeof ac !== 'number' ||
      !Number.isFinite(ac) ||
      !Number.isInteger(ac) ||
      ac < 0 ||
      ac > MAX_VALID_ARENA
    ) {
      return null;
    }
    if (
      typeof maxCap !== 'number' ||
      !Number.isFinite(maxCap) ||
      !Number.isInteger(maxCap) ||
      maxCap < 0 ||
      maxCap > MAX_VALID_SCORE
    ) {
      return null;
    }
    if (
      typeof exp !== 'number' ||
      !Number.isFinite(exp) ||
      !Number.isInteger(exp) ||
      exp <= nowMs
    ) {
      return null;
    }

    return { rid, k, seed, st, cp, ac, maxCap, exp };
  } catch {
    return null;
  }
}

function pruneExpiredRuns(nowMs: number): void {
  for (const [id, exp] of consumedRuns) {
    if (exp <= nowMs) {
      consumedRuns.delete(id);
    }
  }
}

export function consumeRunId(runId: string, nowMs = Date.now()): boolean {
  const id = runId.trim().toLowerCase();
  if (!id || !RUN_ID_PATTERN.test(id)) return false;

  const existingExp = consumedRuns.get(id);
  if (existingExp !== undefined) {
    if (existingExp > nowMs) {
      return false;
    }
    consumedRuns.delete(id);
  }

  if (consumedRuns.size >= MAX_CONSUMED_RUNS) {
    pruneExpiredRuns(nowMs);
    while (consumedRuns.size >= MAX_CONSUMED_RUNS) {
      const oldestKey = consumedRuns.keys().next().value;
      if (oldestKey === undefined) break;
      consumedRuns.delete(oldestKey);
    }
  }

  consumedRuns.set(id, nowMs + RUN_TOKEN_TTL_MS);
  return true;
}

export function releaseConsumedRunId(runId: string): void {
  consumedRuns.delete(runId.trim().toLowerCase());
}

export function resetConsumedRunsForTest(): void {
  consumedRuns.clear();
}
