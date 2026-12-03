import { logger } from "@/lib/logger";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export type RateLimitFailPolicy = "open" | "closed";

export interface RateLimiter {
  check(
    key: string,
    limit: number,
    windowMs: number,
  ): Promise<RateLimitResult>;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export class InMemoryRateLimiter implements RateLimiter {
  private readonly store = new Map<string, RateLimitBucket>();

  async check(
    key: string,
    limit = 20,
    windowMs = 60_000,
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const existing = this.store.get(key);

    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      this.store.set(key, { count: 1, resetAt });
      return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
    }

    if (existing.count >= limit) {
      return { allowed: false, remaining: 0, resetAt: existing.resetAt };
    }

    existing.count += 1;
    this.store.set(key, existing);
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      resetAt: existing.resetAt,
    };
  }

  clear() {
    this.store.clear();
  }
}

/**
 * Fixed-window distributed rate limiter backed by Upstash Redis REST API.
 * Uses a single pipeline request: INCR key + PEXPIRE key windowMs NX + PTTL key.
 */
export class UpstashRestRateLimiter implements RateLimiter {
  constructor(
    private readonly restUrl: string,
    private readonly restToken: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async check(
    key: string,
    limit = 20,
    windowMs = 60_000,
  ): Promise<RateLimitResult> {
    const baseUrl = this.restUrl.replace(/\/$/, "");
    const response = await this.fetchImpl(`${baseUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["PEXPIRE", key, windowMs, "NX"],
        ["PTTL", key],
      ]),
    });

    if (!response.ok) {
      throw new Error(`Upstash REST rate limit error: ${response.status}`);
    }

    const results = (await response.json()) as Array<{
      result?: number;
      error?: string;
    }>;

    if (results.some((r) => r.error)) {
      throw new Error(
        results.find((r) => r.error)?.error ?? "Upstash pipeline error",
      );
    }

    const count = Number(results[0]?.result ?? 1);
    const pttl = Number(results[2]?.result ?? windowMs);
    const resetAt = Date.now() + (pttl > 0 ? pttl : windowMs);

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  }
}

const defaultMemoryLimiter = new InMemoryRateLimiter();

export function createRateLimiter(): RateLimiter {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return new UpstashRestRateLimiter(url, token);
  }
  return defaultMemoryLimiter;
}

/**
 * Failure policy:
 * - Auth routes MUST pass failPolicy: "closed" so an outage in the remote
 *   limiter never disables brute-force protection.
 * - AI routes MUST pass failPolicy: "open" with a logged warning so a transient
 *   Redis outage degrades gracefully instead of blocking workspace users.
 */
export async function checkRateLimitWithPolicy(
  key: string,
  limit = 20,
  windowMs = 60_000,
  failPolicy: RateLimitFailPolicy = "open",
  limiter: RateLimiter = createRateLimiter(),
): Promise<RateLimitResult> {
  try {
    return await limiter.check(key, limit, windowMs);
  } catch (error) {
    const resetAt = Date.now() + windowMs;
    if (failPolicy === "closed") {
      logger.error(
        "Rate limiter failed (fail-closed policy applied)",
        "lib/rate-limit",
        {
          key,
          error: error instanceof Error ? error.message : String(error),
        },
      );
      return { allowed: false, remaining: 0, resetAt };
    }

    logger.warn(
      "Rate limiter failed (fail-open policy applied)",
      "lib/rate-limit",
      {
        key,
        error: error instanceof Error ? error.message : String(error),
      },
    );
    return { allowed: true, remaining: limit, resetAt };
  }
}

/**
 * Synchronous in-memory helper retained for unit tests and local checks.
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
): RateLimitResult {
  const now = Date.now();
  // Delegate to synchronous map logic via InMemoryRateLimiter internal store
  const store = (
    defaultMemoryLimiter as unknown as { store: Map<string, RateLimitBucket> }
  ).store;
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  store.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function clearRateLimitStore() {
  defaultMemoryLimiter.clear();
}
