import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isMockPaymentsEnabled } from "@/lib/env";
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

  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || isMockPaymentsEnabled()) {
    return NextResponse.json({
      account_name: "GROVE TEST ACCOUNT",
      mock_mode: true,
    });
  }

  const url = `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
    parsed.data.account_number
  )}&bank_code=${encodeURIComponent(parsed.data.bank_code)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${secret}` },
    cache: "no-store",
  });
  const json = await res.json();

  if (!res.ok || !json.status || !json.data?.account_name) {
    return NextResponse.json(
      { error: json.message || "Could not verify bank account." },
      { status: 400 }
    );
  }

  return NextResponse.json({ account_name: json.data.account_name });
}
