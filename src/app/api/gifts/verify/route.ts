import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAndConfirmGift } from "@/lib/gift-verify";
import { hashIp } from "@/lib/logger";
import { rateLimitSliding } from "@/lib/rate-limit";

/**
 * Fallback verification endpoint called by /[slug]?paid=1&ref=...
 * Idempotent and rate-limited. Verifies via VelvPay API by velv_transaction_id.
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
    .select(
      "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, ip_hash"
    )
    .eq("payment_ref", ref)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Unknown reference" }, { status: 404 });
  }

  const outcome = await verifyAndConfirmGift({
    admin,
    gift: existing,
    ip,
    auditAction: "gift_verified_fallback",
    auditPath: "/api/gifts/verify",
  });

  if (outcome.mockMode) {
    return NextResponse.json({
      verified: false,
      status: outcome.status,
      mock_mode: true,
    });
  }

  if (outcome.error && outcome.status === "pending") {
    const statusCode = outcome.error.includes("not configured") ? 503 : 400;
    return NextResponse.json({ error: outcome.error }, { status: statusCode });
  }

  if (outcome.status === "underpaid" || outcome.status === "amount_mismatch") {
    return NextResponse.json(
      {
        verified: false,
        status: outcome.status,
        error: outcome.error || "Amount mismatch",
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    verified: outcome.verified,
    status: outcome.status,
  });
}
