// Security utilities: sanitization, profanity filter, rate limiting, currency formatting

const PROFANITY_LIST = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "cunt",
  "dick",
  "pussy",
  "whore",
  "slut",
  "nigger",
  "faggot",
  "retard",
];

/**
 * Strips HTML tags and control characters, trims, and limits length.
 */
export function sanitizeUserText(input: string | null | undefined, maxLen = 280): string {
  if (!input) return "";
  return input
    .replace(/<[^>]*>?/gm, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Checks for basic profanity using word-boundary matching.
 */
export function containsProfanity(text: string): boolean {
  if (!text) return false;
  const normalized = text.toLowerCase();
  return PROFANITY_LIST.some((word) => {
    const regex = new RegExp(`\\b${word}\\b`, "i");
    return regex.test(normalized);
  });
}

/**
 * Formats kobo into Nigerian Naira (₦).
 */
export function formatNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `₦${naira.toLocaleString("en-NG")}`;
}

export const RESERVED_SLUGS = new Set([
  "demo",
  "new",
  "login",
  "signin",
  "signup",
  "auth",
  "dashboard",
  "api",
  "admin",
  "dev",
  "leaderboard",
  "icon",
  "apple-icon",
  "opengraph-image",
  "manifest.webmanifest",
  "how-it-works",
  "features",
  "for-creators",
  "for-groups",
  "for-occasions",
  "security",
  "pricing",
  "faq",
  "about",
  "contact",
  "help",
  "terms",
  "privacy",
  "refund-policy",
  "community-guidelines",
  "mock-checkout",
  "reset-password",
  "sitemap.xml",
  "robots.txt",
]);

/**
 * Validates URL-safe slug / username (3-30 chars, lowercase letters, numbers, - and _).
 */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9_-]{3,30}$/.test(slug);
}

export const isValidUsername = isValidSlug;

/**
 * Simple in-memory sliding-window rate limiter for serverless / Node runtimes.
 * For multi-instance production scale, back with Upstash Redis.
 */
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 12,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
