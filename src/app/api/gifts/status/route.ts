import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimitSliding, resolveClientIp } from "@/lib/rate-limit";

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
  if (!ref || ref.length > 120) {
    return NextResponse.json({ error: "Missing ref" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ status: "pending" });
  }

  const { data: gift } = await admin
    .from("gifts")
    .select("status, va_expires_at")
    .eq("payment_ref", ref)
    .maybeSingle();

  if (!gift) {
    return NextResponse.json({ status: "unknown" }, { status: 404 });
  }

  let status: "pending" | "confirmed" | "failed" | "expired" =
    gift.status === "confirmed"
      ? "confirmed"
      : gift.status === "failed"
        ? "failed"
        : "pending";

  if (
    status === "pending" &&
    gift.va_expires_at &&
    new Date(gift.va_expires_at).getTime() <= Date.now()
  ) {
    status = "expired";
  }

  return NextResponse.json({ status });
}
