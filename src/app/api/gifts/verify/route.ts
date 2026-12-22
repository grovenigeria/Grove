import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMockPaymentsEnabled } from "@/lib/env";
import { getPaymentClient } from "@/lib/payments";

/**
 * Fallback verification endpoint called by /[slug]?paid=1&ref=...
 * in case the payment webhook is delayed. Idempotent.
 */
export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("ref")?.trim();
  if (!ref || ref.length > 100) {
    return NextResponse.json({ error: "Missing or invalid ref" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const { data: existing } = await admin
    .from("gifts")
    .select("id, status, amount_kobo, charge_kobo")
    .eq("payment_ref", ref)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Unknown reference" }, { status: 404 });
  }

  if (existing.status === "confirmed") {
    return NextResponse.json({ verified: true, status: "confirmed" });
  }

  if (isMockPaymentsEnabled()) {
    return NextResponse.json({
      verified: false,
      status: existing.status,
      mock_mode: true,
    });
  }

  let verifyResult;
  try {
    const paymentClient = getPaymentClient();
    verifyResult = await paymentClient.verifyTransaction(ref);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Payment provider not configured";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  if (!verifyResult.verified) {
    return NextResponse.json({
      verified: false,
      status: verifyResult.status,
    });
  }

  if (verifyResult.currency !== "NGN") {
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }

  const { error: rpcError } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: ref,
    p_paid_amount_kobo: verifyResult.amountKobo,
    p_currency: "NGN",
  });

  if (rpcError) {
    return NextResponse.json({ error: rpcError.message }, { status: 400 });
  }

  return NextResponse.json({ verified: true, status: "confirmed" });
}
