import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import {
  ACCOUNT_NOT_FOUND_ERROR,
  ACCOUNT_VERIFY_ERROR,
  getBankResolver,
  validateBankAccountWithActiveList,
} from "@/lib/bank-resolver";
import { logStructured } from "@/lib/logger";

const resolveSchema = z
  .object({
    bank_code: z.string().min(2).max(16),
    account_number: z
      .string()
      .regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
  })
  .strict();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await rateLimitSliding(`payout:resolve:${user.id}`, 10, 300);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many account checks. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = resolveSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid account details." },
      { status: 400 }
    );
  }

  const bankCheck = await validateBankAccountWithActiveList(
    parsed.data.bank_code,
    parsed.data.account_number
  );
  if (!bankCheck.ok) {
    return NextResponse.json({ error: bankCheck.error }, { status: 400 });
  }

  try {
    const resolver = getBankResolver();
    const resolved = await resolver.resolveAccount(
      parsed.data.bank_code,
      parsed.data.account_number
    );
    return NextResponse.json({
      account_name: resolved.accountName,
      provider: resolver.id,
      mock_mode: resolver.id === "mock",
    });
  } catch (err) {
    const message =
      err instanceof Error && err.message === ACCOUNT_NOT_FOUND_ERROR
        ? ACCOUNT_NOT_FOUND_ERROR
        : ACCOUNT_VERIFY_ERROR;
    logStructured("warn", "payout.resolve_failed", {
      userId: user.id,
      bankCode: parsed.data.bank_code,
      accountLast4: parsed.data.account_number.slice(-4),
      reason: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
