import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeUserText } from "@/lib/security";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { hashIp } from "@/lib/logger";
import { sendNewsletterConfirmEmail } from "@/lib/email";

const newsletterSchema = z
  .object({
    email: z.string().email("Please enter a valid email address."),
    turnstileToken: z.string().max(2048).optional(),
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

  const rl = await rateLimitSliding(`newsletter:${hashIp(ip)}`, 8, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = newsletterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please enter a valid email." },
      { status: 400 }
    );
  }

  const turnstileOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!turnstileOk) {
    return NextResponse.json(
      { error: "Security check failed. Please try again." },
      { status: 403 }
    );
  }

  const email = sanitizeUserText(parsed.data.email.toLowerCase(), 120);
  const confirmToken = randomBytes(24).toString("hex");

  const admin = createAdminClient();
  if (admin) {
    const { data: existing } = await admin
      .from("newsletter_subscribers")
      .select("confirmed")
      .eq("email", email)
      .maybeSingle();

    if (existing?.confirmed) {
      return NextResponse.json({ ok: true, alreadyConfirmed: true }, { status: 200 });
    }

    const { error } = await admin.from("newsletter_subscribers").upsert(
      {
        email,
        confirmed: false,
        confirm_token: confirmToken,
      },
      { onConflict: "email" }
    );

    if (error) {
      return NextResponse.json(
        { error: "Could not subscribe right now." },
        { status: 500 }
      );
    }
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
  const confirmUrl = `${appUrl}/api/newsletter/confirm?token=${encodeURIComponent(
    confirmToken
  )}`;

  await sendNewsletterConfirmEmail({ email, confirmUrl });

  return NextResponse.json({ ok: true, doubleOptIn: true }, { status: 201 });
}
