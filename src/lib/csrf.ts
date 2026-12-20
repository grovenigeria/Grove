import { NextRequest, NextResponse } from "next/server";

/**
 * Same-origin CSRF guard for state-changing API routes.
 * Paystack webhooks are exempt (verified via HMAC SHA512 signature).
 */
export function verifySameOrigin(req: NextRequest): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const origin = req.headers.get("origin");
  const host = req.headers.get("host");

  if (!origin || !host) {
    // Allow same-origin server-to-server or curl in non-production only if host matches
    if (process.env.NODE_ENV !== "production") return null;
    return NextResponse.json({ error: "CSRF check failed: missing origin" }, { status: 403 });
  }

  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      return NextResponse.json({ error: "CSRF check failed: origin mismatch" }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "CSRF check failed: invalid origin" }, { status: 403 });
  }

  return null;
}
