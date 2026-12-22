import { NextRequest, NextResponse } from "next/server";
import { logSecurityEvent } from "@/lib/logger";

/**
 * VelvPay webhook skeleton.
 * Rejects all requests until VelvPay webhook signature verification and payload handling are implemented.
 */
async function rejectUnconfigured(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  await logSecurityEvent({
    eventType: "velvpay_webhook_unconfigured",
    severity: "medium",
    ip: clientIp,
    path: "/api/webhooks/velvpay",
    detail: "Rejected request to unconfigured VelvPay webhook endpoint",
  });

  return NextResponse.json({ error: "VelvPay webhook not configured" }, { status: 501 });
}

export async function POST(req: NextRequest) {
  return rejectUnconfigured(req);
}

export async function GET(req: NextRequest) {
  return rejectUnconfigured(req);
}
