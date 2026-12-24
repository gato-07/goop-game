interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const MAX_ENTRIES = 2000;
const entries = new Map<string, RateLimitEntry>();

function pruneExpired(nowMs: number): void {
  for (const [k, entry] of entries) {
    if (entry.resetAt <= nowMs) {
      entries.delete(k);
    }
  }
}

export function checkRateLimit(
  bucket: string,
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs = Date.now(),
): { allowed: boolean; retryAfterSec: number } {
  const safeWindowMs = Math.max(1, windowMs);
  if (maxRequests <= 0) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(safeWindowMs / 1000)) };
  }

  const mapKey = `${bucket}:${key}`;
  const existing = entries.get(mapKey);

  if (existing && existing.resetAt > nowMs) {
    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000));
      return { allowed: false, retryAfterSec };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing) {
    entries.delete(mapKey);
  }

  if (entries.size >= MAX_ENTRIES) {
    pruneExpired(nowMs);
    while (entries.size >= MAX_ENTRIES) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey === undefined) break;
      entries.delete(oldestKey);
    }
  }

  entries.set(mapKey, { count: 1, resetAt: nowMs + safeWindowMs });
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimitsForTest(): void {
  entries.clear();
}
