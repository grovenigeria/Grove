import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMockPaymentsEnabled } from "@/lib/env";
import { logStructured, logSecurityEvent } from "@/lib/logger";

function verifyCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const authHeader = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (authHeader.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
}

export async function GET(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    await logSecurityEvent({
      eventType: "cron_unauthorized",
      severity: "high",
      ip: req.headers.get("x-forwarded-for"),
      path: "/api/cron/reconcile",
      detail: "Invalid or missing CRON_SECRET",
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }
  const now = Date.now();
  const tenMinutesAgo = new Date(now - 10 * 60 * 1000).toISOString();
  const twentyFourHoursAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

  let expiredCount = 0;
  let verifiedCount = 0;
  let mismatchCount = 0;

  // 1. Expire pending gifts older than 24h
  const { data: expiredRows } = await admin
    .from("gifts")
    .update({ status: "failed" })
    .eq("status", "pending")
    .lt("created_at", twentyFourHoursAgo)
    .select("id");
  expiredCount = expiredRows?.length ?? 0;

  // 2. Reconcile pending gifts older than 10 minutes against Paystack
  if (!isMockPaymentsEnabled() && process.env.PAYSTACK_SECRET_KEY) {
    const { data: stalePending } = await admin
      .from("gifts")
      .select("id, payment_ref, amount_kobo, currency")
      .eq("status", "pending")
      .lt("created_at", tenMinutesAgo)
      .gte("created_at", twentyFourHoursAgo)
      .limit(50);

    for (const gift of stalePending ?? []) {
      try {
        const psRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(gift.payment_ref)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
          }
        );
        if (!psRes.ok) continue;
        const psData = await psRes.json();
        const tx = psData?.data;
        if (
          tx?.status === "success" &&
          tx?.currency === "NGN" &&
          Number(tx?.amount) === gift.amount_kobo
        ) {
          await admin.rpc("confirm_gift_and_assign_slot", {
            p_payment_ref: gift.payment_ref,
            p_paid_amount_kobo: Number(tx.amount),
            p_currency: "NGN",
          });
          verifiedCount += 1;
        } else if (tx?.status === "failed" || tx?.status === "abandoned") {
          await admin.from("gifts").update({ status: "failed" }).eq("id", gift.id);
          expiredCount += 1;
        }
      } catch (err) {
        logStructured("warn", "cron_reconcile_verify_error", {
          giftId: gift.id,
          error: String(err),
        });
      }
    }

    // 3. Daily reconciliation check on recent confirmed gifts
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const { data: recentConfirmed } = await admin
      .from("gifts")
      .select("id, payment_ref, amount_kobo, currency")
      .eq("status", "confirmed")
      .gte("created_at", oneDayAgo)
      .limit(100);

    for (const gift of recentConfirmed ?? []) {
      if (gift.payment_ref.startsWith("mock_") || gift.payment_ref.startsWith("seed_")) {
        continue;
      }
      try {
        const psRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(gift.payment_ref)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
          }
        );
        if (!psRes.ok) continue;
        const psData = await psRes.json();
        const tx = psData?.data;
        if (
          tx?.status !== "success" ||
          tx?.currency !== "NGN" ||
          Number(tx?.amount) !== gift.amount_kobo
        ) {
          mismatchCount += 1;
          await admin.from("reconciliation_issues").insert({
            payment_ref: gift.payment_ref,
            gift_id: gift.id,
            issue_type: "amount_or_status_mismatch",
            expected_kobo: gift.amount_kobo,
            actual_kobo: Number(tx?.amount ?? 0),
            detail: `Paystack status=${tx?.status ?? "unknown"} currency=${tx?.currency ?? "unknown"}`,
          });
        }
      } catch {
        // Skip transient network error
      }
    }
  }

  // 4. Aggregate presence events into minute buckets and purge >7d raw rows
  try {
    const bucketCutoff = new Date(now - 2 * 60 * 1000).toISOString();
    const { data: recentPresence } = await admin
      .from("presence_events")
      .select("session_id, path, surface, created_at")
      .gte("created_at", bucketCutoff);

    if (recentPresence && recentPresence.length > 0) {
      const minuteIso = new Date(Math.floor(now / 60000) * 60000).toISOString();
      const totalSessions = new Set(recentPresence.map((r) => r.session_id)).size;
      const giftSessions = new Set(
        recentPresence.filter((r) => r.surface === "gift_link").map((r) => r.session_id)
      ).size;
      const marketingSessions = new Set(
        recentPresence.filter((r) => r.surface === "marketing").map((r) => r.session_id)
      ).size;

      await admin.from("presence_minute_buckets").upsert(
        {
          bucket_minute: minuteIso,
          concurrent_sessions: totalSessions,
          gift_link_sessions: giftSessions,
          marketing_sessions: marketingSessions,
        },
        { onConflict: "bucket_minute" }
      );
    }

    await admin.from("presence_events").delete().lt("created_at", sevenDaysAgo);
  } catch {
    // Non-fatal telemetry cleanup
  }

  logStructured("info", "cron_reconcile_completed", {
    expiredCount,
    verifiedCount,
    mismatchCount,
  });

  return NextResponse.json({
    ok: true,
    expiredCount,
    verifiedCount,
    mismatchCount,
  });
}
