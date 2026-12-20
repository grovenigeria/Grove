import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMockPaymentsEnabled } from "@/lib/env";

export async function GET() {
  const startedAt = Date.now();
  const checks: Record<string, { ok: boolean; latencyMs?: number }> = {};

  // Database check
  const dbStart = Date.now();
  try {
    const admin = createAdminClient();
    if (!admin) {
      checks.database = { ok: false, latencyMs: Date.now() - dbStart };
    } else {
      const { error } = await admin.from("trees").select("id").limit(1);
      checks.database = { ok: !error, latencyMs: Date.now() - dbStart };
    }
  } catch {
    checks.database = { ok: false, latencyMs: Date.now() - dbStart };
  }

  // Paystack reachability (skip network call if mock payments is on)
  if (isMockPaymentsEnabled()) {
    checks.paystack = { ok: true, latencyMs: 0 };
  } else {
    const psStart = Date.now();
    try {
      const res = await fetch("https://api.paystack.co/bank?perPage=1", {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY ?? ""}`,
        },
        signal: AbortSignal.timeout(3000),
      });
      checks.paystack = { ok: res.ok, latencyMs: Date.now() - psStart };
    } catch {
      checks.paystack = { ok: false, latencyMs: Date.now() - psStart };
    }
  }

  // Redis check
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const rStart = Date.now();
    try {
      const res = await fetch(`${process.env.UPSTASH_REDIS_REST_URL}/ping`, {
        headers: {
          Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
        },
        signal: AbortSignal.timeout(2000),
      });
      checks.redis = { ok: res.ok, latencyMs: Date.now() - rStart };
    } catch {
      checks.redis = { ok: false, latencyMs: Date.now() - rStart };
    }
  } else {
    checks.redis = { ok: process.env.NODE_ENV !== "production", latencyMs: 0 };
  }

  const allOk = Object.values(checks).every((c) => c.ok);
  return NextResponse.json(
    {
      status: allOk ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      checks,
    },
    { status: allOk ? 200 : 503 }
  );
}
