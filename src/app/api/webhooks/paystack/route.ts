import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendGiftReceivedEmail } from "@/lib/email";
import {
  getPaystackAllowedIps,
  getPaystackWebhookSecret,
  isMockPaymentsEnabled,
} from "@/lib/env";
import { hashIp, logSecurityEvent, logStructured } from "@/lib/logger";
import { recordPaymentFailure } from "@/lib/rate-limit";

function verifySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expectedHex = createHmac("sha512", secret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expectedHex, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return timingSafeEqual(sigBuf, expBuf);
}

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const allowedIps = getPaystackAllowedIps();
  if (allowedIps.length > 0 && !isMockPaymentsEnabled() && !allowedIps.includes(clientIp)) {
    await logSecurityEvent({
      eventType: "webhook_ip_rejected",
      severity: "high",
      ip: clientIp,
      path: "/api/webhooks/paystack",
      detail: `Rejected webhook from non-allowlisted IP`,
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const secret = getPaystackWebhookSecret();
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifySignature(rawBody, signature, secret)) {
    await logSecurityEvent({
      eventType: "webhook_bad_signature",
      severity: "high",
      ip: clientIp,
      path: "/api/webhooks/paystack",
      detail: "Invalid x-paystack-signature",
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: {
    event?: string;
    data?: {
      reference?: string;
      amount?: number;
      currency?: string;
      status?: string;
    };
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const eventType = payload.event ?? "unknown";
  const ref = payload.data?.reference;

  // Log verified webhook receipt
  const { data: logRow } = await admin
    .from("webhook_logs")
    .insert({
      provider: "paystack",
      event_type: eventType,
      payment_ref: ref ?? null,
      status: "verified",
      payload: { event: eventType, reference: ref ?? null },
    })
    .select("id")
    .maybeSingle();

  if (eventType === "charge.failed" && ref) {
    const { data: failedGift } = await admin
      .from("gifts")
      .select("id, ip_hash")
      .eq("payment_ref", ref)
      .maybeSingle();
    if (failedGift?.ip_hash) {
      await recordPaymentFailure(failedGift.ip_hash);
    }
    if (logRow?.id) {
      await admin.from("webhook_logs").update({ status: "processed" }).eq("id", logRow.id);
    }
    return NextResponse.json({ received: true });
  }

  if (eventType !== "charge.success") {
    if (logRow?.id) {
      await admin.from("webhook_logs").update({ status: "ignored" }).eq("id", logRow.id);
    }
    return NextResponse.json({ received: true });
  }

  const paidAmountKobo = Number(payload.data?.amount ?? 0);
  const currency = String(payload.data?.currency ?? "").toUpperCase();
  const txStatus = payload.data?.status;

  if (!ref || !Number.isFinite(paidAmountKobo) || paidAmountKobo <= 0 || currency !== "NGN" || txStatus !== "success") {
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "failed", error_message: "Invalid charge.success payload fields" })
        .eq("id", logRow.id);
    }
    return NextResponse.json({ received: true });
  }

  const { data: pendingGift } = await admin
    .from("gifts")
    .select("id, status, amount_kobo, charge_kobo, currency")
    .eq("payment_ref", ref)
    .maybeSingle();

  if (!pendingGift) {
    // Unknown reference: return 200 without leaking information
    if (logRow?.id) {
      await admin.from("webhook_logs").update({ status: "ignored" }).eq("id", logRow.id);
    }
    return NextResponse.json({ received: true });
  }

  if (pendingGift.status === "confirmed") {
    if (logRow?.id) {
      await admin.from("webhook_logs").update({ status: "processed" }).eq("id", logRow.id);
    }
    return NextResponse.json({ received: true, idempotent: true });
  }

  const expectedCharge = pendingGift.charge_kobo > 0 ? pendingGift.charge_kobo : pendingGift.amount_kobo;
  if (paidAmountKobo !== expectedCharge && paidAmountKobo !== pendingGift.amount_kobo) {
    await logSecurityEvent({
      eventType: "webhook_amount_mismatch",
      severity: "critical",
      ip: clientIp,
      path: "/api/webhooks/paystack",
      detail: `Ref ${ref}: expected ${expectedCharge}, got ${paidAmountKobo}`,
    });
    if (logRow?.id) {
      await admin
        .from("webhook_logs")
        .update({ status: "failed", error_message: "Amount mismatch" })
        .eq("id", logRow.id);
    }
    return NextResponse.json({ received: true });
  }

  // Double-check against Paystack verify API in live mode
  if (!isMockPaymentsEnabled() && process.env.PAYSTACK_SECRET_KEY) {
    try {
      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
        {
          headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
          cache: "no-store",
        }
      );
      const verifyJson = await verifyRes.json();
      const vData = verifyJson?.data;
      if (
        !verifyRes.ok ||
        vData?.status !== "success" ||
        String(vData?.currency ?? "").toUpperCase() !== "NGN" ||
        Number(vData?.amount) !== paidAmountKobo
      ) {
        await logSecurityEvent({
          eventType: "webhook_verify_api_mismatch",
          severity: "critical",
          ip: clientIp,
          path: "/api/webhooks/paystack",
          detail: `Paystack verify mismatch for ref ${ref}`,
        });
        if (logRow?.id) {
          await admin
            .from("webhook_logs")
            .update({ status: "failed", error_message: "Paystack verify mismatch" })
            .eq("id", logRow.id);
        }
        return NextResponse.json({ received: true });
      }
    } catch (err) {
      logStructured("error", "webhook_paystack_verify_network_error", {
        refHash: hashIp(ref),
        error: String(err),
      });
      return NextResponse.json({ error: "Verification unavailable" }, { status: 500 });
    }
  }

  const { data: confirmedRows, error } = await admin.rpc("confirm_gift_and_assign_slot", {
    p_payment_ref: ref,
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

  // Send gift-received notification email (without gift amount by default)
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
          .eq("payment_ref", ref)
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
