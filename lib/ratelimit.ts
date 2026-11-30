/**
 * In-process rate limiter.
 *
 * A sliding-window counter keyed by an arbitrary string (typically
 * `userId:route` or `ip:route`). Suitable for single-instance deployments and
 * dev; for multi-instance production, swap the store for Redis. The interface
 * is deliberately small so a Redis implementation can be dropped in.
 */

interface WindowEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, WindowEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds to wait before retrying when not allowed. */
  retryAfter: number;
  limit: number;
}

/**
 * Apply a rate limit. `windowMs` is the sliding window length.
 * Returns whether the request is allowed and the current usage.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfter: 0, limit };
  }

  if (entry.count >= limit) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, remaining: 0, retryAfter, limit };
  }

  entry.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - entry.count),
    retryAfter: 0,
    limit,
  };
}

/** Read-only check without consuming a token (for UI hints). */
export function peekRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, remaining: limit, retryAfter: 0, limit };
  }
  return {
    allowed: entry.count < limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfter: Math.ceil((entry.resetAt - now) / 1000),
    limit,
  };
}

/** Test/reset helper: clear all buckets. */
export function resetRateLimits(): void {
  buckets.clear();
}

/** Predefined AI endpoint limits, aligned with plan tiers. */
export const AI_RATE_LIMITS = {
  chat: { limit: 60, windowMs: 60_000 },
  rewrite: { limit: 30, windowMs: 60_000 },
  workflow: { limit: 20, windowMs: 60_000 },
} as const;
