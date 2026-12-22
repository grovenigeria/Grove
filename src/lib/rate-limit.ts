import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { checkRateLimit as memoryRateLimit } from "@/lib/security";
import { isSecuritySoftMode } from "@/lib/env";

let redisClient: Redis | null = null;
let warnedMissingRedis = false;

function getRedis(): Redis | null {
  if (redisClient) return redisClient;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  redisClient = new Redis({ url, token });
  return redisClient;
}

const limiters = new Map<string, Ratelimit>();

export async function rateLimitSliding(
  key: string,
  maxRequests: number,
  windowSec: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const redis = getRedis();
  if (!redis) {
    if (isSecuritySoftMode()) {
      if (!warnedMissingRedis) {
        warnedMissingRedis = true;
        console.warn(
          "[Grove Security Soft Mode] Upstash Redis keys missing; using in-memory rate limiter."
        );
      }
      return memoryRateLimit(key, maxRequests, windowSec * 1000);
    }
    if (process.env.NODE_ENV === "production") {
      if (!warnedMissingRedis) {
        warnedMissingRedis = true;
        console.warn(
          "[Grove Security] Upstash Redis keys missing in production; failing closed."
        );
      }
      return { allowed: false, retryAfterSec: 60 };
    }
    return memoryRateLimit(key, maxRequests, windowSec * 1000);
  }

  const bucketKey = `${maxRequests}:${windowSec}`;
  let limiter = limiters.get(bucketKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxRequests, `${windowSec} s`),
      analytics: false,
      prefix: "grove_rl",
    });
    limiters.set(bucketKey, limiter);
  }

  const res = await limiter.limit(key);
  return {
    allowed: res.success,
    retryAfterSec: res.success ? 0 : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000)),
  };
}

// Card-testing protection: track failed/abandoned attempts per IP+UA fingerprint
const failureStore = new Map<string, { count: number; resetAt: number; blockedUntil: number }>();

export function recordPaymentFailure(fingerprint: string): {
  requireTurnstile: boolean;
  blocked: boolean;
  slowDownMs: number;
} {
  const now = Date.now();
  const windowMs = 30 * 60_000; // 30 minutes
  let entry = failureStore.get(fingerprint);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 1, resetAt: now + windowMs, blockedUntil: 0 };
  } else {
    entry.count += 1;
  }

  if (entry.count >= 10) {
    entry.blockedUntil = now + 60 * 60_000; // block for 1 hour
  }

  failureStore.set(fingerprint, entry);

  return {
    requireTurnstile: entry.count >= 5,
    blocked: entry.blockedUntil > now,
    slowDownMs: entry.count >= 5 ? Math.min(2000, entry.count * 200) : 0,
  };
}

export function checkCardTestingStatus(fingerprint: string): {
  requireTurnstile: boolean;
  blocked: boolean;
  slowDownMs: number;
} {
  const now = Date.now();
  const entry = failureStore.get(fingerprint);
  if (!entry || entry.resetAt <= now) {
    return { requireTurnstile: false, blocked: false, slowDownMs: 0 };
  }
  return {
    requireTurnstile: entry.count >= 5,
    blocked: entry.blockedUntil > now,
    slowDownMs: entry.count >= 5 ? Math.min(2000, entry.count * 200) : 0,
  };
}
