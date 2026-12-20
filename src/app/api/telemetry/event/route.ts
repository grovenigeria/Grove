import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimitSliding } from "@/lib/rate-limit";
import { hashIp } from "@/lib/logger";

const eventSchema = z
  .object({
    eventName: z.enum([
      "page_view",
      "gift_start",
      "payment_started",
      "payment_succeeded",
      "payment_failed",
      "tree_created",
      "share_clicked",
      "install_prompted",
      "install_accepted",
      "report_submitted",
    ]),
    sessionId: z.string().min(8).max(64),
    path: z.string().min(1).max(160),
    referrer: z.string().max(240).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const rl = await rateLimitSliding(`telemetry:event:${hashIp(ip)}`, 60, 60);
  if (!rl.allowed) {
    return NextResponse.json({ ok: true });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = eventSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  }

  const ua = req.headers.get("user-agent") ?? "";
  const deviceType = /mobile|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop";
  const country = req.headers.get("x-vercel-ip-country") ?? "NG";

  const admin = createAdminClient();
  if (admin) {
    await admin.from("events").insert({
      event_name: parsed.data.eventName,
      session_id: parsed.data.sessionId,
      path: parsed.data.path,
      referrer: parsed.data.referrer ?? null,
      device_type: deviceType,
      country,
    });
  }

  return NextResponse.json({ ok: true });
}
