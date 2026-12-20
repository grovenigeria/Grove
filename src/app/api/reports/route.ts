import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { hashIp, logSecurityEvent } from "@/lib/logger";
import { sanitizeUserText } from "@/lib/security";

const reportSchema = z
  .object({
    treeId: z.string().uuid(),
    reason: z.enum([
      "impersonation",
      "scam_or_fraud",
      "harassment",
      "inappropriate_content",
      "other",
    ]),
    details: z.string().max(500).optional(),
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await rateLimitSliding(`report:${hashIp(ip)}`, 5, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many reports submitted. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report." },
      { status: 400 }
    );
  }

  const turnstileOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!turnstileOk) {
    await logSecurityEvent({
      eventType: "turnstile_failed",
      severity: "medium",
      ip,
      path: "/api/reports",
      detail: "Turnstile failed on report",
    });
    return NextResponse.json(
      { error: "Security check failed. Please try again." },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: tree } = await admin
    .from("trees")
    .select("id")
    .eq("id", parsed.data.treeId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!tree) {
    return NextResponse.json({ error: "Tree not found." }, { status: 404 });
  }

  const { error } = await admin.from("reports").insert({
    tree_id: tree.id,
    reason: parsed.data.reason,
    details: parsed.data.details ? sanitizeUserText(parsed.data.details, 500) : null,
    reporter_ip_hash: hashIp(ip),
    status: "open",
  });

  if (error) {
    return NextResponse.json({ error: "Could not submit report." }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
