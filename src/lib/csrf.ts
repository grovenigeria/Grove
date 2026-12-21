import type { NextRequest } from "next/server";

/**
 * Same-origin CSRF guard for state-changing API routes.
 * Returns true if the request is same-origin (or safe method), false otherwise.
 * Paystack webhooks are exempt (verified via HMAC SHA512 signature).
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host");

  if (!host) {
    return process.env.NODE_ENV !== "production";
  }

  const candidate = origin || referer;
  if (!candidate) {
    // Allow missing Origin/Referer only in local dev
    return process.env.NODE_ENV !== "production";
  }

  try {
    const candidateHost = new URL(candidate).host;
    return candidateHost === host;
  } catch {
    return false;
  }
}
