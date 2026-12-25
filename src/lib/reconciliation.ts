import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Records at most one open reconciliation issue per gift+issue_type (or payment_ref+issue_type).
 * Updates the existing unresolved row instead of inserting duplicates on repeated cron runs.
 */
export async function upsertOpenReconciliationIssue(
  admin: SupabaseClient,
  input: {
    paymentRef: string;
    giftId?: string | null;
    issueType: string;
    expectedKobo: number;
    actualKobo: number;
    velvReference?: string | null;
    velvTransactionId?: string | null;
    detail: string;
  }
) {
  let existingQuery = admin
    .from("reconciliation_issues")
    .select("id")
    .eq("issue_type", input.issueType)
    .eq("resolved", false);

  if (input.giftId) {
    existingQuery = existingQuery.eq("gift_id", input.giftId);
  } else {
    existingQuery = existingQuery.eq("payment_ref", input.paymentRef);
  }

  const { data: existing } = await existingQuery.limit(1).maybeSingle();

  if (existing?.id) {
    await admin
      .from("reconciliation_issues")
      .update({
        expected_kobo: input.expectedKobo,
        actual_kobo: input.actualKobo,
        velv_reference: input.velvReference ?? null,
        velv_transaction_id: input.velvTransactionId ?? null,
        detail: input.detail,
      })
      .eq("id", existing.id);
    return existing.id as string;
  }

  const { data: inserted } = await admin
    .from("reconciliation_issues")
    .insert({
      payment_ref: input.paymentRef,
      gift_id: input.giftId ?? null,
      issue_type: input.issueType,
      expected_kobo: input.expectedKobo,
      actual_kobo: input.actualKobo,
      velv_reference: input.velvReference ?? null,
      velv_transaction_id: input.velvTransactionId ?? null,
      detail: input.detail,
    })
    .select("id")
    .maybeSingle();

  return (inserted?.id as string | undefined) ?? null;
}

/**
 * Auto-resolves any open reconciliation / needs_review rows when a gift is confirmed.
 */
export async function resolveReconciliationIssuesForGift(
  admin: SupabaseClient,
  params: { giftId?: string | null; paymentRef?: string | null; resolution?: string }
) {
  const patch = {
    resolved: true,
    resolution: params.resolution ?? "auto_confirmed",
    resolved_at: new Date().toISOString(),
  };

  if (params.giftId) {
    await admin
      .from("reconciliation_issues")
      .update(patch)
      .eq("gift_id", params.giftId)
      .eq("resolved", false);
  }
  if (params.paymentRef) {
    await admin
      .from("reconciliation_issues")
      .update(patch)
      .eq("payment_ref", params.paymentRef)
      .eq("resolved", false);
  }
}

const REAL_SUSPICIOUS_EVENTS = new Set([
  "velvpay_webhook_amount_mismatch",
  "velvpay_webhook_currency_mismatch",
  "velvpay_verify_api_mismatch",
  "velvpay_webhook_bad_signature",
  "velvpay_webhook_replay",
  "paystack_webhook_amount_mismatch",
  "paystack_webhook_bad_signature",
  "verify_amount_mismatch",
  "verify_currency_mismatch",
  "card_testing_blocked",
]);

export function isRealSuspiciousPaymentEvent(eventType: string): boolean {
  return REAL_SUSPICIOUS_EVENTS.has(eventType);
}

export function shouldCountReconciliationIssueAsSuspicious(issue: {
  resolved?: boolean;
  issue_type?: string;
  gift_status?: string | null;
}): boolean {
  if (issue.resolved) return false;
  if (
    issue.gift_status === "pending" ||
    issue.gift_status === "abandoned" ||
    issue.gift_status === "confirmed" ||
    issue.gift_status === "expired"
  ) {
    return false;
  }
  return (
    issue.issue_type === "needs_review" ||
    issue.issue_type === "amount_or_status_mismatch"
  );
}
