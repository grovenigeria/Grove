import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimitSliding } from "@/lib/rate-limit";
import { hashIp } from "@/lib/logger";

const pingSchema = z
  .object({
    sessionId: z.string().min(8).max(64),
    path: z.string().min(1).max(160),
    surface: z.enum(["gift_link", "marketing", "app"]).default("marketing"),
  })
  .strict();

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const rl = await rateLimitSliding(`telemetry:ping:${hashIp(ip)}`, 30, 60);
  if (!rl.allowed) {
    return NextResponse.json({ ok: true });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = pingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ping" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (admin) {
    await admin.from("presence_events").insert({
      session_id: parsed.data.sessionId,
      path: parsed.data.path,
      surface: parsed.data.surface,
    });
  }

  return NextResponse.json({ ok: true });
}
