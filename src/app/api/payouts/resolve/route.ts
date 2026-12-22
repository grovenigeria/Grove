import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isMockPaymentsEnabled } from "@/lib/env";
import { getPaymentClient } from "@/lib/payments";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";

const resolveSchema = z
  .object({
    bank_code: z.string().min(2).max(12),
    account_number: z.string().regex(/^\d{10}$/, "Account number must be 10 digits."),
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
      { error: "Too many account checks. Please wait." },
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

  if (isMockPaymentsEnabled()) {
    return NextResponse.json({
      account_name: "GROVE TEST ACCOUNT",
      mock_mode: true,
    });
  }

  try {
    const paymentClient = getPaymentClient();
    const resolved = await paymentClient.resolveBankAccount({
      bankCode: parsed.data.bank_code,
      accountNumber: parsed.data.account_number,
    });
    return NextResponse.json({ account_name: resolved.accountName });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not verify bank account.";
    const status = message.includes("not configured") ? 503 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
