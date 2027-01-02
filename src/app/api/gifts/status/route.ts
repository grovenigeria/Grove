import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAndConfirmGift } from "@/lib/gift-verify";
import { rateLimitSliding, resolveClientIp } from "@/lib/rate-limit";

const AUTO_VERIFY_AFTER_MS = 20_000;

export async function GET(req: NextRequest) {
  const client = resolveClientIp(req.headers);
  const rl = await rateLimitSliding(`gifts:status:${client.rateLimitSubject}`, 60, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many status checks." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const ref = req.nextUrl.searchParams.get("ref")?.trim();
  const forceCheck = req.nextUrl.searchParams.get("check") === "1";
  if (!ref || ref.length > 120) {
    return NextResponse.json({ error: "Missing ref" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ status: "pending" });
  }

  const { data: gift } = await admin
    .from("gifts")
    .select(
      "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, va_expires_at, created_at, ip_hash"
    )
    .eq("payment_ref", ref)
    .maybeSingle();

  if (!gift) {
    return NextResponse.json({ status: "unknown" }, { status: 404 });
  }

  if (gift.status === "confirmed") {
    return NextResponse.json({
      status: "confirmed",
      amountKobo: Number(gift.charge_kobo || gift.amount_kobo || 0),
    });
  }

  const isExpired =
    gift.status === "pending" &&
    Boolean(gift.va_expires_at) &&
    new Date(String(gift.va_expires_at)).getTime() <= Date.now();

  if (isExpired) {
    return NextResponse.json({ status: "expired" });
  }

  if (gift.status === "failed") {
    return NextResponse.json({ status: "failed" });
  }

  const createdMs = gift.created_at ? Date.parse(String(gift.created_at)) : 0;
  const ageMs = Number.isFinite(createdMs) && createdMs > 0 ? Date.now() - createdMs : 0;

  if (gift.status === "pending" && (forceCheck || ageMs >= AUTO_VERIFY_AFTER_MS)) {
    const giftRl = await rateLimitSliding(`gifts:velv_verify:${gift.id}`, 1, 10);
    if (giftRl.allowed) {
      const outcome = await verifyAndConfirmGift({
        admin,
        gift,
        ip: client.ip ?? "unknown",
        auditAction: forceCheck ? "gift_verified_manual_button" : "gift_verified_poll",
        auditPath: "/api/gifts/status",
      });

      if (outcome.status === "confirmed") {
        return NextResponse.json({
          status: "confirmed",
          amountKobo: outcome.amountKobo ?? Number(gift.charge_kobo || gift.amount_kobo || 0),
        });
      }
      if (outcome.status === "underpaid") {
        return NextResponse.json({
          status: "underpaid",
          amountKobo: outcome.amountKobo,
          expectedKobo: outcome.expectedKobo,
        });
      }
      if (outcome.status === "expired" || outcome.status === "failed" || outcome.status === "abandoned") {
        return NextResponse.json({ status: outcome.status });
      }
    } else if (forceCheck) {
      return NextResponse.json({
        status: "pending",
        rateLimited: true,
        retryAfterSec: giftRl.retryAfterSec,
      });
    }
  }

  return NextResponse.json({ status: "pending" });
}
