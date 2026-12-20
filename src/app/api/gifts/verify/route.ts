import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMockPaymentsEnabled } from "@/lib/env";

/**
 * Fallback verification endpoint called by /[slug]?paid=1&ref=...
 * in case the Paystack webhook is delayed. Idempotent.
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

  const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
  if (!paystackSecret) {
    return NextResponse.json({ error: "Paystack not configured" }, { status: 503 });
  }

  const verifyRes = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
    {
      headers: { Authorization: `Bearer ${paystackSecret}` },
      cache: "no-store",
    }
  );
  const verifyJson = await verifyRes.json();
  const tx = verifyJson?.data;

  if (!verifyRes.ok || !verifyJson.status || tx?.status !== "success") {
    return NextResponse.json({
      verified: false,
      status: tx?.status ?? "pending",
    });
  }

  const currency = String(tx?.currency ?? "").toUpperCase();
  const paidAmount = Number(tx?.amount ?? 0);
  if (currency !== "NGN") {
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }

  const { error: rpcError } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: ref,
    p_paid_amount_kobo: paidAmount,
    p_currency: "NGN",
  });

  if (rpcError) {
    return NextResponse.json({ error: rpcError.message }, { status: 400 });
  }

  return NextResponse.json({ verified: true, status: "confirmed" });
}
