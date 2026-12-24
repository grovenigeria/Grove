import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMockPaymentsEnabled } from "@/lib/env";
import { getPaymentClient } from "@/lib/payments";
import { resolveReconciliationIssuesForGift } from "@/lib/reconciliation";
import { hashIp, logAuditEvent, logSecurityEvent } from "@/lib/logger";
import { rateLimitSliding, recordPaymentFailure } from "@/lib/rate-limit";

/**
 * Fallback verification endpoint called by /[slug]?paid=1&ref=...
 * in case the payment webhook is delayed. Idempotent and rate-limited.
 */
export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await rateLimitSliding(`gifts:verify:ip:${hashIp(ip)}`, 30, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification checks. Please wait." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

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
    .select("id, tree_id, status, amount_kobo, charge_kobo, ip_hash")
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
  let providerId = "unknown";
  try {
    const paymentClient = getPaymentClient();
    providerId = paymentClient.id;
    verifyResult = await paymentClient.verifyTransaction(ref);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Payment provider not configured";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  if (
    verifyResult.status === "failed" ||
    verifyResult.status === "abandoned" ||
    verifyResult.status === "expired"
  ) {
    await admin
      .from("gifts")
      .update({ status: "failed" })
      .eq("id", existing.id)
      .eq("status", "pending");
    await recordPaymentFailure(existing.ip_hash || hashIp(ip));
    return NextResponse.json({ verified: false, status: verifyResult.status });
  }

  if (!verifyResult.verified) {
    return NextResponse.json({
      verified: false,
      status: verifyResult.status,
    });
  }

  if (verifyResult.currency !== "NGN") {
    await logSecurityEvent({
      eventType: "verify_currency_mismatch",
      severity: "critical",
      ip,
      path: "/api/gifts/verify",
      detail: `Unsupported currency ${verifyResult.currency}`,
    });
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
  }

  const expectedCharge = Number(existing.charge_kobo || existing.amount_kobo);
  if (verifyResult.amountKobo !== expectedCharge) {
    await logSecurityEvent({
      eventType: "verify_amount_mismatch",
      severity: "critical",
      ip,
      path: "/api/gifts/verify",
      detail: `Ref ${ref}: expected ${expectedCharge}, got ${verifyResult.amountKobo}`,
    });
    return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
  }

  const { error: rpcError } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: ref,
    p_paid_amount_kobo: verifyResult.amountKobo,
    p_currency: "NGN",
  });

  if (rpcError) {
    return NextResponse.json({ error: rpcError.message }, { status: 400 });
  }

  await resolveReconciliationIssuesForGift(admin, {
    giftId: existing.id,
    paymentRef: ref,
  });

  await logAuditEvent({
    actorId: null,
    actorEmail: null,
    actorRole: "system",
    action: "gift_verified_fallback",
    targetType: "gift",
    targetId: existing.id,
    ip,
    metadata: { provider: providerId, tree_id: existing.tree_id },
  });

  return NextResponse.json({ verified: true, status: "confirmed" });
}
