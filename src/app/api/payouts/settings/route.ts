import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPayoutHoldHours, getRecentAuthMaxAgeMs } from "@/lib/env";
import {
  ACCOUNT_NOT_FOUND_ERROR,
  ACCOUNT_VERIFY_ERROR,
  getBankResolver,
  getBankResolverProviderId,
  isSavedAccountVerified,
  validateBankAccountWithActiveList,
} from "@/lib/bank-resolver";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { logAuditEvent, logStructured } from "@/lib/logger";
import { checkRecentAuth } from "@/lib/recent-auth";
import { sendBankChangeNoticeEmail } from "@/lib/email";

const bankSettingsSchema = z
  .object({
    bankCode: z.string().min(2).max(16),
    bankName: z.string().min(2).max(80).optional(),
    accountNumber: z
      .string()
      .regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
    confirmed: z.literal(true, {
      error: "Please confirm that this is your bank account.",
    }),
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

  const provider = getBankResolverProviderId();
  const bankVerified = isSavedAccountVerified(data, { provider });

  return NextResponse.json({ settings: data ?? null, bankVerified });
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

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const authCheck = checkRecentAuth({
    user,
    session,
    maxAgeMs: getRecentAuthMaxAgeMs(),
  });

  logStructured(authCheck.ok ? "info" : "warn", "payout.settings.recent_auth_check", {
    ok: authCheck.ok,
    ageSec: authCheck.ageSec,
    limitSec: authCheck.limitSec,
    source: authCheck.source,
    reason: authCheck.reason,
    hasSession: Boolean(session),
    ...authCheck.diagnostics,
  });

  if (!authCheck.ok) {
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

  const { bankCode, accountNumber } = parsed.data;
  const bankCheck = await validateBankAccountWithActiveList(bankCode, accountNumber);
  if (!bankCheck.ok) {
    return NextResponse.json({ error: bankCheck.error }, { status: 400 });
  }
  const bankName = bankCheck.bankName;

  let resolvedAccountName: string;
  try {
    const resolver = getBankResolver();
    const resolved = await resolver.resolveAccount(bankCode, accountNumber);
    resolvedAccountName = resolved.accountName;
  } catch (err) {
    const message =
      err instanceof Error && err.message === ACCOUNT_NOT_FOUND_ERROR
        ? ACCOUNT_NOT_FOUND_ERROR
        : ACCOUNT_VERIFY_ERROR;
    return NextResponse.json({ error: message }, { status: 400 });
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
  const cooldownUntil =
    holdHours > 0
      ? new Date(Date.now() + holdHours * 3600 * 1000).toISOString()
      : null;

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
