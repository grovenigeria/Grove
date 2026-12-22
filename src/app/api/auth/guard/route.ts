import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { hashIp, logSecurityEvent } from "@/lib/logger";

const authGuardSchema = z
  .object({
    action: z.enum(["otp_send", "otp_verify", "signin", "signup", "magic", "reset"]),
    turnstileToken: z.string().max(2048).optional(),
    failureCount: z.number().int().min(0).max(20).default(0),
  })
  .strict();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = authGuardSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { action, turnstileToken, failureCount } = parsed.data;
  const maxAttempts = action === "otp_send" ? 5 : action === "otp_verify" ? 8 : 12;
  const windowSec = action === "otp_send" ? 600 : 600;

  const rl = await rateLimitSliding(`auth:${action}:${hashIp(ip)}`, maxAttempts, windowSec);
  if (!rl.allowed) {
    await logSecurityEvent({
      eventType: "auth_rate_limit",
      severity: "medium",
      ip,
      path: "/api/auth/guard",
      detail: `Rate limit exceeded for ${action}`,
    });
    return NextResponse.json(
      { error: `Too many attempts. Please wait ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const needsTurnstile =
    action === "otp_send" || action === "signup" || failureCount >= 3;

  if (needsTurnstile) {
    const turnstile = await verifyTurnstileToken(turnstileToken, ip);
    if (!turnstile.ok) {
      const isDev = process.env.NODE_ENV !== "production";
      return NextResponse.json(
        {
          error: isDev
            ? `[turnstile] ${turnstile.error || "Turnstile verification failed."}`
            : "Please complete the security check.",
        },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ allowed: true });
}
