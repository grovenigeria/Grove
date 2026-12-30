/**
 * Anti-impersonation, brand-word blocklist, and scam/URL filter.
 * Edit these arrays to add or remove blocked patterns.
 */

export const RESERVED_BRAND_SLUGS = new Set([
  "grove",
  "admin",
  "support",
  "paystack",
  "bank",
  "official",
  "help",
  "security",
  "staff",
  "moderator",
  "team",
  "billing",
  "payout",
  "payouts",
  "verify",
  "verification",
  "demo",
  "new",
  "login",
  "signin",
  "signup",
  "dashboard",
  "api",
  "badge",
  "leaderboard",
  "dev",
  "auth",
  "how-it-works",
  "features",
  "for-creators",
  "for-groups",
  "for-occasions",
  "pricing",
  "faq",
  "about",
  "contact",
  "terms",
  "privacy",
  "refund-policy",
  "community-guidelines",
  "mock-checkout",
  "reset-password",
  "sitemap.xml",
  "robots.txt",
]);

export const IMPERSONATION_PATTERNS: RegExp[] = [
  /\b(grove|paystack|cbn|efcc|zenith|gtbank|accessbank|firstbank|uba|kuda|opay|palmpay)\s*(official|support|admin|help|verify|desk)\b/i,
  /\b(wizkid|davido|burna\s*boy|tiwa\s*savage|rema|asake|tems|don\s*jazzy|tinubu|obi|atiku)\b/i,
  /\b(double\s*your\s*money|guaranteed\s*returns|investment\s*scheme|send\s*to\s*claim)\b/i,
];

export function isBlockedSlugOrTitle(slug: string, title = ""): string | null {
  const cleanSlug = slug.trim().toLowerCase();
  if (RESERVED_BRAND_SLUGS.has(cleanSlug)) {
    return "That link is reserved. Please choose another.";
  }

  for (const word of ["grove", "paystack", "admin", "support", "official"]) {
    if (cleanSlug.includes(word)) {
      return `Links cannot contain the reserved word "${word}".`;
    }
  }

  for (const pattern of IMPERSONATION_PATTERNS) {
    if (pattern.test(title) || pattern.test(cleanSlug)) {
      return "That title or link appears to impersonate a brand or public figure.";
    }
  }

  return null;
}

/**
 * Strips URLs and common phishing links from giver names & wish messages.
 */
export function stripUrlsAndScamText(input: string): string {
  return input
    .replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/\bwww\.\S+/gi, "[link removed]")
    .replace(/\b[a-z0-9-]+\.(com|ng|org|net|xyz|io|co|app|gifts)\b(\/\S*)?/gi, "[link removed]")
    .trim();
}
