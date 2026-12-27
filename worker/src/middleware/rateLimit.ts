import type { Env } from '../types';

const FALLBACK_WINDOW_MS = 60_000;
const FALLBACK_MAX_REQUESTS = 20;
const MAX_TRACKED_KEYS = 2_000;

const memoryBuckets = new Map<string, number[]>();

function checkMemoryRateLimit(key: string): {
  allowed: boolean;
  retryAfterSec?: number;
} {
  const now = Date.now();
  const windowStart = now - FALLBACK_WINDOW_MS;

  if (memoryBuckets.size > MAX_TRACKED_KEYS) {
    memoryBuckets.clear();
  }

  const timestamps = (memoryBuckets.get(key) ?? []).filter(
    (ts) => ts > windowStart
  );

  if (timestamps.length >= FALLBACK_MAX_REQUESTS) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + FALLBACK_WINDOW_MS - now) / 1000)
    );
    memoryBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  memoryBuckets.set(key, timestamps);
  return { allowed: true };
}

/**
 * Applies Cloudflare's native Rate Limiting binding when configured, plus a
 * lightweight per-isolate sliding-window guard for local dev and defense-in-depth.
 * For strict global limits across all edge locations, migrate this to Durable Objects.
 */
export async function checkRateLimit(
  env: Env,
  key: string
): Promise<{ allowed: boolean; retryAfterSec?: number }> {
  if (env.AI_RATE_LIMITER) {
    try {
      const { success } = await env.AI_RATE_LIMITER.limit({ key });
      if (!success) {
        return { allowed: false, retryAfterSec: 60 };
      }
    } catch {
      // Fall through to isolate guard if binding throws unexpectedly.
    }
  }

  return checkMemoryRateLimit(key);
}
