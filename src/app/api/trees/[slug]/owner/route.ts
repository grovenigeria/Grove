import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeUserText } from "@/lib/security";
import { getMaxBoxesPerGift } from "@/lib/env";
import { isBlockedSlugOrTitle } from "@/lib/blocklist";
import { verifySameOrigin } from "@/lib/csrf";
import { logAuditEvent } from "@/lib/logger";

const patchTreeSchema = z
  .object({
    action: z.enum(["update_tree", "toggle_gift_hidden"]).default("update_tree"),
    title: z.string().min(3).max(60).optional(),
    is_amounts_public: z.boolean().optional(),
    include_wishes_on_share: z.boolean().optional(),
    show_on_leaderboard: z.boolean().optional(),
    is_active: z.boolean().optional(),
    goal_amount_kobo: z.number().int().min(100000).nullable().optional(),
    max_boxes_per_gift: z.number().int().min(1).optional(),
    giftId: z.string().uuid().optional(),
    isHidden: z.boolean().optional(),
  })
  .strict();

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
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

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: tree } = await admin
    .from("trees")
    .select("*")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (!tree || tree.owner_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [tiersRes, giftsRes, payoutsRes, ownerRes, ledgerRes] = await Promise.all([
    admin
      .from("gift_tiers")
      .select("*")
      .eq("tree_id", tree.id)
      .order("sort_order", { ascending: true }),
    admin
      .from("gifts")
      .select("*")
      .eq("tree_id", tree.id)
      .eq("status", "confirmed")
      .order("created_at", { ascending: false }),
    admin
      .from("payouts")
      .select("*")
      .eq("tree_id", tree.id)
      .order("created_at", { ascending: false }),
    admin
      .from("users")
      .select(
        "bank_name, bank_code, account_number, account_name, payout_cooldown_until, display_name"
      )
      .eq("id", user.id)
      .maybeSingle(),
    admin
      .from("ledger_entries")
      .select("entry_type, amount_kobo")
      .eq("tree_id", tree.id),
  ]);

  const gifts = giftsRes.data ?? [];
  const totalRaisedKobo = gifts.reduce((acc, g) => acc + Number(g.amount_kobo || 0), 0);
  const totalFeesKobo = gifts.reduce(
    (acc, g) => acc + (g.cover_fee ? 0 : Number(g.fee_kobo || 0)),
    0
  );
  const totalBoxes = gifts.reduce((acc, g) => acc + Number(g.quantity || 1), 0);

  // Compute available balance from immutable ledger entries (fallback if no ledger rows)
  const ledgerRows = ledgerRes.data ?? [];
  const hasLedger = ledgerRows.length > 0;
  const ledgerBalanceKobo = ledgerRows.reduce((sum, row) => {
    if (row.entry_type === "owner_balance_credit") return sum + Number(row.amount_kobo);
    if (row.entry_type === "payout_debit" || row.entry_type === "refund") {
      return sum - Number(row.amount_kobo);
    }
    return sum;
  }, 0);

  const payouts = payoutsRes.data ?? [];
  const paidOrPendingKobo = payouts
    .filter((p) => p.status === "pending" || p.status === "paid")
    .reduce((acc, p) => acc + Number(p.amount_kobo || 0), 0);

  const availableBalanceKobo = hasLedger
    ? Math.max(0, ledgerBalanceKobo)
    : Math.max(0, totalRaisedKobo - totalFeesKobo - paidOrPendingKobo);

  return NextResponse.json({
    tree,
    tiers: tiersRes.data ?? [],
    gifts,
    payouts,
    ownerBank: ownerRes.data ?? null,
    summary: {
      totalRaisedKobo,
      totalFeesKobo,
      availableBalanceKobo,
      totalBoxes,
      giftCount: gifts.length,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { slug } = await context.params;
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

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: tree } = await admin
    .from("trees")
    .select("id, owner_id")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (!tree || tree.owner_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchTreeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.action === "toggle_gift_hidden" && data.giftId) {
    await admin
      .from("gifts")
      .update({ is_hidden: Boolean(data.isHidden) })
      .eq("id", data.giftId)
      .eq("tree_id", tree.id);

    return NextResponse.json({ ok: true });
  }

  const updateFields: Record<string, unknown> = {};
  if (typeof data.title === "string") {
    const cleanTitle = sanitizeUserText(data.title, 60);
    const blockReason = isBlockedSlugOrTitle(slug, cleanTitle);
    if (blockReason) {
      return NextResponse.json({ error: blockReason }, { status: 400 });
    }
    updateFields.title = cleanTitle;
  }
  if (typeof data.is_amounts_public === "boolean") {
    updateFields.is_amounts_public = data.is_amounts_public;
  }
  if (typeof data.include_wishes_on_share === "boolean") {
    updateFields.include_wishes_on_share = data.include_wishes_on_share;
  }
  if (typeof data.show_on_leaderboard === "boolean") {
    updateFields.show_on_leaderboard = data.show_on_leaderboard;
  }
  if (typeof data.is_active === "boolean") {
    updateFields.is_active = data.is_active;
  }
  if (data.goal_amount_kobo !== undefined) {
    updateFields.goal_amount_kobo = data.goal_amount_kobo;
  }
  if (typeof data.max_boxes_per_gift === "number") {
    updateFields.max_boxes_per_gift = Math.min(
      data.max_boxes_per_gift,
      getMaxBoxesPerGift()
    );
  }

  if (Object.keys(updateFields).length > 0) {
    await admin.from("trees").update(updateFields).eq("id", tree.id);
  }

  await logAuditEvent({
    actorId: user.id,
    actorEmail: user.email ?? null,
    actorRole: "owner",
    action: "tree_updated",
    targetType: "tree",
    targetId: tree.id,
    metadata: { updatedKeys: Object.keys(updateFields) },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { slug } = await context.params;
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

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: tree } = await admin
    .from("trees")
    .select("id, owner_id")
    .eq("slug", slug)
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!tree || tree.owner_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Block ending if there is an unpaid balance or pending payout
  const [payoutsRes, ledgerRes, giftsRes] = await Promise.all([
    admin.from("payouts").select("amount_kobo, status").eq("tree_id", tree.id),
    admin.from("ledger_entries").select("entry_type, amount_kobo").eq("tree_id", tree.id),
    admin
      .from("gifts")
      .select("amount_kobo, fee_kobo, cover_fee")
      .eq("tree_id", tree.id)
      .eq("status", "confirmed"),
  ]);

  const payouts = payoutsRes.data ?? [];
  const hasPendingPayout = payouts.some(
    (p) => p.status === "pending" || p.status === "processing"
  );
  if (hasPendingPayout) {
    return NextResponse.json(
      { error: "Withdraw your balance first. You have a pending payout." },
      { status: 409 }
    );
  }

  const ledgerRows = ledgerRes.data ?? [];
  const gifts = giftsRes.data ?? [];
  const totalRaisedKobo = gifts.reduce((acc, g) => acc + Number(g.amount_kobo || 0), 0);
  const totalFeesKobo = gifts.reduce(
    (acc, g) => acc + (g.cover_fee ? 0 : Number(g.fee_kobo || 0)),
    0
  );
  const paidOrPendingKobo = payouts
    .filter((p) => p.status === "pending" || p.status === "paid" || p.status === "processing")
    .reduce((acc, p) => acc + Number(p.amount_kobo || 0), 0);

  const availableBalanceKobo =
    ledgerRows.length > 0
      ? Math.max(
          0,
          ledgerRows.reduce((sum, row) => {
            if (row.entry_type === "owner_balance_credit") return sum + Number(row.amount_kobo);
            if (row.entry_type === "payout_debit" || row.entry_type === "refund") {
              return sum - Number(row.amount_kobo);
            }
            return sum;
          }, 0)
        )
      : Math.max(0, totalRaisedKobo - totalFeesKobo - paidOrPendingKobo);

  if (availableBalanceKobo > 0) {
    return NextResponse.json(
      { error: "Withdraw your balance first." },
      { status: 409 }
    );
  }

  // Soft-end so financial/ledger records are never lost and slug can be reused
  await admin
    .from("trees")
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq("id", tree.id)
    .eq("owner_id", user.id);

  await logAuditEvent({
    actorId: user.id,
    actorEmail: user.email ?? null,
    actorRole: "owner",
    action: "tree_ended",
    targetType: "tree",
    targetId: tree.id,
  });

  return NextResponse.json({ ok: true });
}
