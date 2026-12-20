import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeUserText } from "@/lib/security";
import { sendContactNotificationEmail } from "@/lib/email";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { hashIp } from "@/lib/logger";

const contactSchema = z
  .object({
    name: z.string().min(2, "Name is required.").max(80),
    email: z.string().email("Please enter a valid email."),
    message: z.string().min(5, "Message must be at least 5 characters.").max(1000),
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

  const rl = await rateLimitSliding(`contact:${hashIp(ip)}`, 6, 60);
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

  const parsed = contactSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid contact form." },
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

  const name = sanitizeUserText(parsed.data.name, 80);
  const email = sanitizeUserText(parsed.data.email, 120);
  const message = sanitizeUserText(parsed.data.message, 1000);

  const admin = createAdminClient();
  if (admin) {
    const { error } = await admin
      .from("contact_messages")
      .insert({ name, email, message });

    if (error) {
      return NextResponse.json(
        { error: "Could not save message right now." },
        { status: 500 }
      );
    }
  }

  await sendContactNotificationEmail({ name, email, message });

  return NextResponse.json({ ok: true }, { status: 201 });
}
