import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isMockPaymentsEnabled } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const mockCheckoutSchema = z.object({
  reference: z.string().min(4),
  amount_kobo: z.number().int().positive(),
});

/**
 * Server-side helper for MOCK_PAYMENTS=true.
 * Confirms a pending mock gift through the same idempotent confirm_gift_and_assign_slot RPC.
 */
export async function POST(req: NextRequest) {
  if (!isMockPaymentsEnabled()) {
    return NextResponse.json(
      { error: "Mock checkout is disabled." },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = mockCheckoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { error } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: parsed.data.reference,
    p_paid_amount_kobo: parsed.data.amount_kobo,
    p_currency: "NGN",
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Mock confirmation failed" },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}
