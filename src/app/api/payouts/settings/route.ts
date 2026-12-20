import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMockPaymentsEnabled, getPayoutHoldHours } from "@/lib/env";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { logAuditEvent } from "@/lib/logger";
import { sendBankChangeNoticeEmail } from "@/lib/email";

const bankSettingsSchema = z
  .object({
    bankCode: z.string().min(2).max(16),
    bankName: z.string().min(2).max(80),
    accountNumber: z.string().regex(/^\d{10}$/, "Account number must be 10 digits."),
  })
  .strict();

export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data } = await admin
    .from("users")
    .select(
      "bank_name, bank_code, account_number, account_name, bank_updated_at, payout_cooldown_until"
    )
    .eq("id", user.id)
    .maybeSingle();

  return NextResponse.json({ settings: data ?? null });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Require recent sign-in within 10 minutes to change payout bank details
  const lastSignInMs = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0;
  if (!lastSignInMs || Date.now() - lastSignInMs > 10 * 60 * 1000) {
    return NextResponse.json(
      {
        error: "Please sign in again before changing your payout bank account.",
        requiresReauth: true,
      },
      { status: 403 }
    );
  }

  const rl = await rateLimitSliding(`payout:settings:${user.id}`, 5, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many bank updates. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bankSettingsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid bank details" },
      { status: 400 }
    );
  }

  const { bankCode, bankName, accountNumber } = parsed.data;
  let resolvedAccountName = "Verified Account Holder";

  const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
  if (!isMockPaymentsEnabled() && paystackSecret) {
    const res = await fetch(
      `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
        accountNumber
      )}&bank_code=${encodeURIComponent(bankCode)}`,
      {
        headers: { Authorization: `Bearer ${paystackSecret}` },
        cache: "no-store",
      }
    );
    const json = await res.json();
    if (!res.ok || !json.status || !json.data?.account_name) {
      return NextResponse.json(
        { error: json.message || "Could not verify that bank account." },
        { status: 400 }
      );
    }
    resolvedAccountName = String(json.data.account_name);
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: existingUser } = await admin
    .from("users")
    .select("email, display_name, account_number, bank_name")
    .eq("id", user.id)
    .maybeSingle();

  const holdHours = getPayoutHoldHours();
  const isBankChange =
    Boolean(existingUser?.account_number) &&
    existingUser?.account_number !== accountNumber;
  const cooldownUntil = new Date(Date.now() + holdHours * 3600 * 1000).toISOString();

  await admin.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? existingUser?.email ?? "",
      bank_code: bankCode,
      bank_name: bankName,
      account_number: accountNumber,
      account_name: resolvedAccountName,
      bank_updated_at: new Date().toISOString(),
      payout_cooldown_until: cooldownUntil,
    },
    { onConflict: "id" }
  );

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  await logAuditEvent({
    actorId: user.id,
    actorEmail: user.email ?? null,
    actorRole: "owner",
    action: isBankChange ? "bank_details_changed" : "bank_details_added",
    targetType: "user",
    targetId: user.id,
    ip,
    metadata: {
      bankName,
      accountLast4: accountNumber.slice(-4),
      cooldownUntil,
    },
  });

  if (existingUser?.email || user.email) {
    await sendBankChangeNoticeEmail({
      email: existingUser?.email || user.email || "",
      bankName,
      accountLast4: accountNumber.slice(-4),
      cooldownHours: holdHours,
    });
  }

  return NextResponse.json({
    ok: true,
    accountName: resolvedAccountName,
    cooldownUntil,
  });
}
