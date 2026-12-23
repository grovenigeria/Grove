import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { logAuditEvent } from "@/lib/logger";
import { getDailyPayoutCapKobo, getNewAccountHoldDays } from "@/lib/env";
import {
  getBankResolverProviderId,
  isSavedAccountVerified,
} from "@/lib/bank-resolver";

const payoutRequestSchema = z
  .object({
    treeId: z.string().uuid(),
  })
  .strict();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await rateLimitSliding(`payout:request:${user.id}`, 5, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many payout requests. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = payoutRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing treeId" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: tree } = await admin
    .from("trees")
    .select("id, owner_id, title, is_frozen, deleted_at, created_at")
    .eq("id", parsed.data.treeId)
    .maybeSingle();

  if (!tree || tree.owner_id !== user.id || tree.deleted_at) {
    return NextResponse.json({ error: "Tree not found" }, { status: 404 });
  }
  if (tree.is_frozen) {
    return NextResponse.json(
      { error: "This tree is currently frozen and payouts are held." },
      { status: 403 }
    );
  }

  const { data: ownerProfile } = await admin
    .from("users")
    .select(
      "bank_code, bank_name, account_number, account_name, payout_cooldown_until, is_banned, created_at"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (ownerProfile?.is_banned) {
    return NextResponse.json({ error: "Account restricted from payouts." }, { status: 403 });
  }

  if (!ownerProfile || !isSavedAccountVerified(ownerProfile, { provider: getBankResolverProviderId() })) {
    return NextResponse.json(
      { error: "Verify and confirm your payout bank account first." },
      { status: 400 }
    );
  }

  if (
    ownerProfile.payout_cooldown_until &&
    new Date(ownerProfile.payout_cooldown_until).getTime() > Date.now()
  ) {
    return NextResponse.json(
      {
        error: `Bank account changes have a security hold until ${new Date(
          ownerProfile.payout_cooldown_until
        ).toLocaleString()}.`,
      },
      { status: 403 }
    );
  }

  // New account hold check
  const holdDays = getNewAccountHoldDays();
  const accountAgeMs =
    Date.now() - new Date(ownerProfile.created_at ?? tree.created_at).getTime();
  if (accountAgeMs < holdDays * 24 * 3600 * 1000) {
    const { count: priorPayouts } = await admin
      .from("payouts")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id);
    if ((priorPayouts ?? 0) === 0 && accountAgeMs < 48 * 3600 * 1000) {
      return NextResponse.json(
        { error: "First payout on a new account is held for 48 hours for safety." },
        { status: 403 }
      );
    }
  }

  // Check daily payout cap
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const { data: todayPayouts } = await admin
    .from("payouts")
    .select("amount_kobo")
    .eq("owner_id", user.id)
    .neq("status", "rejected")
    .gte("created_at", startOfDay.toISOString());

  const todayTotalKobo = (todayPayouts ?? []).reduce(
    (sum, p) => sum + Number(p.amount_kobo || 0),
    0
  );
  const dailyCap = getDailyPayoutCapKobo();
  if (todayTotalKobo >= dailyCap) {
    return NextResponse.json(
      { error: "Daily payout limit reached. Try again tomorrow." },
      { status: 429 }
    );
  }

  // Atomic ledger-based payout request RPC
  const { data: payoutRow, error: rpcErr } = await admin.rpc("request_tree_payout", {
    p_tree_id: tree.id,
    p_min_kobo: 100000,
  });

  if (rpcErr) {
    return NextResponse.json({ error: rpcErr.message }, { status: 400 });
  }

  const created = Array.isArray(payoutRow) ? payoutRow[0] : payoutRow;

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  await logAuditEvent({
    actorId: user.id,
    actorEmail: user.email ?? null,
    actorRole: "owner",
    action: "payout_requested",
    targetType: "payout",
    targetId: created?.id ?? tree.id,
    ip,
    metadata: {
      treeId: tree.id,
      amountKobo: created?.amount_kobo ?? 0,
    },
  });

  return NextResponse.json({ payout: created }, { status: 201 });
}
