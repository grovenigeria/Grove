import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendGiftReceivedEmail } from "@/lib/email";
import { getVelvPayConfig, isMockPaymentsEnabled } from "@/lib/env";
import { hashIp, logAuditEvent, logSecurityEvent, logStructured } from "@/lib/logger";
import { recordPaymentFailure } from "@/lib/rate-limit";
import { normalizeVelvPayStatus, velvpayProvider } from "@/lib/payments/velvpay";
import {
  resolveReconciliationIssuesForGift,
  upsertOpenReconciliationIssue,
} from "@/lib/reconciliation";

const MAX_REPLAY_AGE_MS = 15 * 60 * 1000; // 15 minutes

export function verifyVelvPayWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  const cleanSig = signature.trim();
  const expectedHex = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedB64 = createHmac("sha256", secret).update(rawBody).digest("base64");

  const sigBuf = Buffer.from(cleanSig, "utf8");
  const hexBuf = Buffer.from(expectedHex, "utf8");
  if (sigBuf.length === hexBuf.length && timingSafeEqual(sigBuf, hexBuf)) {
    return true;
  }
  const b64Buf = Buffer.from(expectedB64, "utf8");
  if (sigBuf.length === b64Buf.length && timingSafeEqual(sigBuf, b64Buf)) {
    return true;
  }
  return false;
}

function verifyVelvPayAuth(
  req: NextRequest,
  rawBody: string,
  secret: string
): boolean {
  const signature =
    req.headers.get("x-velvpay-signature") || req.headers.get("x-signature");
  if (signature && verifyVelvPayWebhookSignature(rawBody, signature, secret)) {
    return true;
  }
  const authHeader = req.headers.get("authorization") ?? "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const tokenBuf = Buffer.from(token, "utf8");
    const secretBuf = Buffer.from(secret, "utf8");
    if (tokenBuf.length === secretBuf.length && timingSafeEqual(tokenBuf, secretBuf)) {
      return true;
    }
  }
  return false;
}

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const { webhookSecret, secretKey } = getVelvPayConfig();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "VelvPay webhook secret not configured" },
      { status: 500 }
    );
  }

  const rawBody = await req.text();
  const signature =
    req.headers.get("x-velvpay-signature") || req.headers.get("x-signature");
  const hasBearer = (req.headers.get("authorization") ?? "").startsWith("Bearer ");

  logStructured("info", "velvpay.webhook.received", {
    ipHash: hashIp(clientIp),
    hasSignature: Boolean(signature),
    hasBearer,
  });

  if (!verifyVelvPayAuth(req, rawBody, webhookSecret)) {
    logStructured("warn", "velvpay.webhook.auth_failed", {
      ipHash: hashIp(clientIp),
      hasSignature: Boolean(signature),
      hasBearer,
    });
    await logSecurityEvent({
      eventType: "velvpay_webhook_bad_signature",
      severity: "high",
      ip: clientIp,
      path: "/api/webhooks/velvpay",
      detail: signature ? "Invalid VelvPay webhook signature" : "Missing VelvPay webhook signature",
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: {
    event?: string;
    status?: string;
    timestamp?: string | number;
    data?: {
      reference?: string;
      referenceId?: string;
      txId?: string;
      transactionId?: string;
      status?: string;
      amount?: number;
      amountInNaira?: number;
      currency?: string;
      timestamp?: string | number;
      date?: string;
    };
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Reject stale / replayed events if timestamp is provided
  const rawTs = payload.timestamp ?? payload.data?.timestamp ?? payload.data?.date;
  if (rawTs !== undefined && rawTs !== null && rawTs !== "") {
    const parsedMs =
      typeof rawTs === "number"
        ? rawTs < 1e12
          ? rawTs * 1000
          : rawTs
        : Date.parse(String(rawTs));
    if (Number.isFinite(parsedMs)) {
      const ageMs = Date.now() - parsedMs;
      if (ageMs > MAX_REPLAY_AGE_MS || ageMs < -5 * 60 * 1000) {
        await logSecurityEvent({
          eventType: "velvpay_webhook_replay",
          severity: "high",
          ip: clientIp,
          path: "/api/webhooks/velvpay",
          detail: "Rejected stale or future-dated VelvPay webhook event",
        });
        return NextResponse.json({ error: "Stale webhook event" }, { status: 401 });
      }
    }
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const tx = payload.data ?? {};
  const ref = String(
    tx.referenceId || tx.reference || tx.txId || tx.transactionId || ""
  ).trim();
  const txId = String(tx.transactionId || tx.txId || "").trim();

  if (!ref && !txId) {
    return NextResponse.json({ received: true });
  }

  const lookupRef = ref || txId;
  const normalizedStatus = normalizeVelvPayStatus(
    tx.status ?? payload.status ?? payload.event
  );

  // Store minimal audit log in webhook_logs (never log full webhook body or secrets)
  const { data: logRow } = await admin
    .from("webhook_logs")
    .insert({
      provider: "velvpay",
      event_type: String(payload.event ?? normalizedStatus),
      payment_ref: lookupRef,
      status: "received",
    })
    .select("id")
    .maybeSingle();

  let existingGift: {
    id: string;
    tree_id: string;
    payment_ref: string;
    velv_reference?: string | null;
    velv_transaction_id?: string | null;
    status: string;
    amount_kobo: number;
    charge_kobo: number;
    currency: string;
    ip_hash: string | null;
  } | null = null;

  const { data: byPrimaryRef } = await admin
    .from("gifts")
    .select(
      "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, currency, ip_hash"
    )
    .eq("payment_ref", lookupRef)
    .maybeSingle();

  existingGift = byPrimaryRef;

  if (!existingGift && ref) {
    const { data: byVelvRef } = await admin
      .from("gifts")
      .select(
        "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, currency, ip_hash"
      )
      .eq("velv_reference", ref)
      .maybeSingle();
    existingGift = byVelvRef;
  }

  if (!existingGift && txId) {
    const { data: byTxId } = await admin
      .from("gifts")
      .select(
        "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, currency, ip_hash"
      )
      .eq("velv_transaction_id", txId)
      .maybeSingle();
    existingGift = byTxId;
  }

  if (!existingGift) {
    if (normalizedStatus === "success") {
      await upsertOpenReconciliationIssue(admin, {
        paymentRef: lookupRef,
        issueType: "needs_review",
        expectedKobo: 0,
        actualKobo:
          typeof tx.amount === "number"
            ? Math.round(tx.amount)
            : typeof tx.amountInNaira === "number"
              ? Math.round(tx.amountInNaira * 100)
              : 0,
        velvReference: ref || null,
        velvTransactionId: txId || null,
        detail: "Unknown reference on VelvPay success webhook",
      });
    }
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "ignored", error_message: "Unknown reference" })
        .eq("id", logRow.id);
    }
    logStructured("info", "velvpay.webhook.ignored", {
      reason: "unknown_reference",
      refHash: hashIp(lookupRef),
      event: String(payload.event ?? normalizedStatus),
    });
    return NextResponse.json({ received: true });
  }

  if (existingGift.status === "confirmed") {
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "duplicate" })
        .eq("id", logRow.id);
    }
    logStructured("info", "velvpay.webhook.ignored", {
      reason: "already_confirmed",
      giftId: existingGift.id,
    });
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (
    normalizedStatus === "failed" ||
    normalizedStatus === "abandoned" ||
    normalizedStatus === "expired"
  ) {
    await admin
      .from("gifts")
      .update({ status: "failed" })
      .eq("id", existingGift.id)
      .eq("status", "pending");

    await recordPaymentFailure(existingGift.ip_hash || hashIp(clientIp));
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: normalizedStatus })
        .eq("id", logRow.id);
    }
    return NextResponse.json({ received: true, status: normalizedStatus });
  }

  if (normalizedStatus !== "success") {
    logStructured("info", "velvpay.webhook.ignored", {
      reason: "non_success_status",
      giftId: existingGift.id,
      status: normalizedStatus,
    });
    return NextResponse.json({ received: true });
  }

  // Verify currency and amount from webhook payload
  const currency = String(tx.currency ?? "NGN").toUpperCase();
  if (currency !== "NGN") {
    await logSecurityEvent({
      eventType: "velvpay_webhook_currency_mismatch",
      severity: "critical",
      ip: clientIp,
      path: "/api/webhooks/velvpay",
      detail: `Unsupported currency ${currency}`,
    });
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "failed", error_message: "Currency mismatch" })
        .eq("id", logRow.id);
    }
    return NextResponse.json({ received: true });
  }

  let paidAmountKobo = 0;
  if (typeof tx.amount === "number" && Number.isFinite(tx.amount)) {
    paidAmountKobo = Math.round(tx.amount);
  } else if (typeof tx.amountInNaira === "number" && Number.isFinite(tx.amountInNaira)) {
    paidAmountKobo = Math.round(tx.amountInNaira * 100);
  }

  const expectedCharge = Number(existingGift.charge_kobo || existingGift.amount_kobo);
  if (paidAmountKobo !== expectedCharge) {
    await logSecurityEvent({
      eventType: "velvpay_webhook_amount_mismatch",
      severity: "critical",
      ip: clientIp,
      path: "/api/webhooks/velvpay",
      detail: `Ref ${lookupRef}: expected ${expectedCharge}, got ${paidAmountKobo}`,
    });
    await upsertOpenReconciliationIssue(admin, {
      paymentRef: existingGift.payment_ref || lookupRef,
      giftId: existingGift.id,
      issueType: "needs_review",
      expectedKobo: expectedCharge,
      actualKobo: paidAmountKobo,
      velvReference: existingGift.velv_reference || ref || null,
      velvTransactionId: existingGift.velv_transaction_id || txId || null,
      detail: `Amount mismatch (${paidAmountKobo} vs expected ${expectedCharge})`,
    });
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "failed", error_message: "Amount mismatch" })
        .eq("id", logRow.id);
    }
    return NextResponse.json({ received: true, needsReview: true });
  }

  // Re-verify with VelvPay API before confirming (prefer velv_transaction_id)
  const verifyTargetRef =
    existingGift.velv_transaction_id || existingGift.velv_reference || lookupRef;
  if (!isMockPaymentsEnabled() && secretKey) {
    try {
      const verifyResult = await velvpayProvider.verifyTransaction(verifyTargetRef);
      if (
        !verifyResult.verified ||
        verifyResult.currency !== "NGN" ||
        verifyResult.amountKobo !== paidAmountKobo
      ) {
        await logSecurityEvent({
          eventType: "velvpay_verify_api_mismatch",
          severity: "critical",
          ip: clientIp,
          path: "/api/webhooks/velvpay",
          detail: `VelvPay verify mismatch for ref ${lookupRef}`,
        });
        await upsertOpenReconciliationIssue(admin, {
          paymentRef: existingGift.payment_ref || lookupRef,
          giftId: existingGift.id,
          issueType: "needs_review",
          expectedKobo: expectedCharge,
          actualKobo: verifyResult.amountKobo,
          velvReference: existingGift.velv_reference || ref || null,
          velvTransactionId: existingGift.velv_transaction_id || txId || null,
          detail: `VelvPay verify mismatch (status=${verifyResult.status}, amount=${verifyResult.amountKobo})`,
        });
        if (logRow?.id) {
          await admin
            .from("webhook_logs")
            .update({ status: "failed", error_message: "VelvPay verify mismatch" })
            .eq("id", logRow.id);
        }
        return NextResponse.json({ received: true, needsReview: true });
      }
    } catch (err) {
      logStructured("error", "webhook_velvpay_verify_network_error", {
        refHash: hashIp(lookupRef),
        error: String(err),
      });
      return NextResponse.json({ error: "Verification unavailable" }, { status: 500 });
    }
  }

  const confirmRef = existingGift.payment_ref || lookupRef;

  // Confirm through the existing atomic confirmation path
  const { data: confirmedRows, error } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: confirmRef,
    p_paid_amount_kobo: paidAmountKobo,
    p_currency: "NGN",
  });

  if (error) {
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "failed", error_message: error.message })
        .eq("id", logRow.id);
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (logRow?.id) {
    await admin.from("webhook_logs").update({ status: "processed" }).eq("id", logRow.id);
  }

  logStructured("info", "velvpay.webhook.confirmed", {
    giftId: existingGift.id,
    treeId: existingGift.tree_id,
    amountKobo: paidAmountKobo,
  });

  await resolveReconciliationIssuesForGift(admin, {
    giftId: existingGift.id,
    paymentRef: confirmRef,
  });

  await logAuditEvent({
    actorId: null,
    actorEmail: null,
    actorRole: "system",
    action: "gift_confirmed_velvpay",
    targetType: "gift",
    targetId: existingGift.id,
    ip: clientIp,
    metadata: { tree_id: existingGift.tree_id },
  });

  const confirmed = Array.isArray(confirmedRows) ? confirmedRows[0] : confirmedRows;
  if (confirmed?.tree_id) {
    const { data: treeRow } = await admin
      .from("trees")
      .select("title, slug, owner_id")
      .eq("id", confirmed.tree_id)
      .maybeSingle();

    if (treeRow?.owner_id) {
      const { data: ownerRow } = await admin
        .from("users")
        .select("email")
        .eq("id", treeRow.owner_id)
        .maybeSingle();

      if (ownerRow?.email) {
        const { data: giftRow } = await admin
          .from("gifts")
          .select("giver_name, message")
          .eq("payment_ref", confirmRef)
          .maybeSingle();

        await sendGiftReceivedEmail({
          ownerEmail: ownerRow.email,
          treeTitle: treeRow.title,
          treeSlug: treeRow.slug,
          giverName: giftRow?.giver_name ?? "Someone",
          message: giftRow?.message ?? null,
        });
      }
    }
  }

  return NextResponse.json({ received: true, confirmed: true });
}
