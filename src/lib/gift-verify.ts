import type { SupabaseClient } from "@supabase/supabase-js";
import { isMockPaymentsEnabled } from "@/lib/env";
import { getPaymentClient } from "@/lib/payments";
import { hashIp, logAuditEvent, logSecurityEvent } from "@/lib/logger";
import { recordPaymentFailure } from "@/lib/rate-limit";
import {
  resolveReconciliationIssuesForGift,
  upsertOpenReconciliationIssue,
} from "@/lib/reconciliation";

export interface GiftVerifyRecord {
  id: string;
  tree_id: string;
  payment_ref: string;
  velv_reference?: string | null;
  velv_transaction_id?: string | null;
  status: string;
  amount_kobo: number;
  charge_kobo: number;
  ip_hash: string | null;
  va_expires_at?: string | null;
  created_at?: string;
}

export interface GiftVerifyOutcome {
  verified: boolean;
  status: "pending" | "confirmed" | "failed" | "abandoned" | "expired" | "underpaid" | "amount_mismatch";
  amountKobo?: number;
  expectedKobo?: number;
  error?: string;
  mockMode?: boolean;
}

export async function verifyAndConfirmGift(params: {
  admin: SupabaseClient;
  gift: GiftVerifyRecord;
  ip: string;
  auditAction?: string;
  auditPath?: string;
}): Promise<GiftVerifyOutcome> {
  const {
    admin,
    gift,
    ip,
    auditAction = "gift_verified_fallback",
    auditPath = "/api/gifts/verify",
  } = params;

  const expectedCharge = Number(gift.charge_kobo || gift.amount_kobo);

  if (gift.status === "confirmed") {
    return { verified: true, status: "confirmed", amountKobo: expectedCharge };
  }

  if (isMockPaymentsEnabled()) {
    return {
      verified: false,
      status: gift.status === "failed" ? "failed" : "pending",
      mockMode: true,
    };
  }

  const verifyTarget =
    gift.velv_transaction_id?.trim() ||
    gift.velv_reference?.trim() ||
    gift.payment_ref;

  let verifyResult;
  let providerId = "velvpay";
  try {
    const paymentClient = getPaymentClient();
    providerId = paymentClient.id;
    verifyResult = await paymentClient.verifyTransaction(verifyTarget);
  } catch (err) {
    return {
      verified: false,
      status: "pending",
      error: err instanceof Error ? err.message : "Payment provider not configured",
    };
  }

  if (
    verifyResult.status === "failed" ||
    verifyResult.status === "abandoned" ||
    verifyResult.status === "expired"
  ) {
    await admin
      .from("gifts")
      .update({ status: "failed" })
      .eq("id", gift.id)
      .eq("status", "pending");
    await recordPaymentFailure(gift.ip_hash || hashIp(ip));
    return { verified: false, status: verifyResult.status };
  }

  if (!verifyResult.verified) {
    return { verified: false, status: "pending" };
  }

  if (verifyResult.currency !== "NGN") {
    await logSecurityEvent({
      eventType: "verify_currency_mismatch",
      severity: "critical",
      ip,
      path: auditPath,
      detail: `Unsupported currency ${verifyResult.currency}`,
    });
    return { verified: false, status: "pending", error: "Unsupported currency" };
  }

  if (verifyResult.amountKobo !== expectedCharge) {
    await logSecurityEvent({
      eventType: "verify_amount_mismatch",
      severity: "critical",
      ip,
      path: auditPath,
      detail: `Ref ${gift.payment_ref}: expected ${expectedCharge}, got ${verifyResult.amountKobo}`,
    });
    await upsertOpenReconciliationIssue(admin, {
      paymentRef: gift.payment_ref,
      giftId: gift.id,
      issueType: "needs_review",
      expectedKobo: expectedCharge,
      actualKobo: verifyResult.amountKobo,
      velvReference: gift.velv_reference ?? null,
      velvTransactionId: gift.velv_transaction_id ?? null,
      detail: `Amount mismatch (${verifyResult.amountKobo} vs expected ${expectedCharge})`,
    });

    const isUnderpaid =
      verifyResult.amountKobo > 0 && verifyResult.amountKobo < expectedCharge;
    return {
      verified: false,
      status: isUnderpaid ? "underpaid" : "amount_mismatch",
      amountKobo: verifyResult.amountKobo,
      expectedKobo: expectedCharge,
      error: "Amount mismatch",
    };
  }

  const { error: rpcError } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: gift.payment_ref,
    p_paid_amount_kobo: verifyResult.amountKobo,
    p_currency: "NGN",
  });

  if (rpcError) {
    return { verified: false, status: "pending", error: rpcError.message };
  }

  await resolveReconciliationIssuesForGift(admin, {
    giftId: gift.id,
    paymentRef: gift.payment_ref,
  });

  await logAuditEvent({
    actorId: null,
    actorEmail: null,
    actorRole: "system",
    action: auditAction,
    targetType: "gift",
    targetId: gift.id,
    ip,
    metadata: { provider: providerId, tree_id: gift.tree_id },
  });

  return {
    verified: true,
    status: "confirmed",
    amountKobo: verifyResult.amountKobo,
  };
}
