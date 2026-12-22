import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeUserText } from "@/lib/security";
import { isBlockedSlugOrTitle } from "@/lib/blocklist";
import { verifySameOrigin } from "@/lib/csrf";
import { logAuditEvent } from "@/lib/logger";

const patchTreeSchema = z
  .object({
    action: z.enum(["update_tree", "toggle_gift_hidden"]).default("update_tree"),
    title: z.string().min(3).max(60).optional(),
    is_amounts_public: z.boolean().optional(),
    include_wishes_on_share: z.boolean().optional(),
    is_active: z.boolean().optional(),
    goal_amount_kobo: z.number().int().min(100000).nullable().optional(),
    mode: z.enum(["boxes", "tiers"]).optional(),
    max_boxes_per_gift: z.number().int().min(1).max(50).optional(),
    giftId: z.string().uuid().optional(),
    isHidden: z.boolean().optional(),
    tiers: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          label: z.string().min(1).max(30),
          amount_kobo: z.number().int().min(50000).max(20000000),
          ornament_type: z.enum(["leaf", "lantern", "fruit", "heart"]),
        })
      )
      .min(1)
      .max(6)
      .optional(),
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
  if (typeof data.is_active === "boolean") {
    updateFields.is_active = data.is_active;
  }
  if (data.goal_amount_kobo !== undefined) {
    updateFields.goal_amount_kobo = data.goal_amount_kobo;
  }
  if (data.mode) {
    updateFields.mode = data.mode;
  }
  if (typeof data.max_boxes_per_gift === "number") {
    updateFields.max_boxes_per_gift = data.max_boxes_per_gift;
  }

  if (Object.keys(updateFields).length > 0) {
    await admin.from("trees").update(updateFields).eq("id", tree.id);
  }

  if (data.tiers && data.tiers.length > 0) {
    for (let i = 0; i < data.tiers.length; i++) {
      const t = data.tiers[i];
      if (t.id) {
        await admin
          .from("gift_tiers")
          .update({
            label: sanitizeUserText(t.label, 30),
            amount_kobo: t.amount_kobo,
            ornament_type: t.ornament_type,
            sort_order: i,
          })
          .eq("id", t.id)
          .eq("tree_id", tree.id);
      }
    }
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
    .is("deleted_at", null)
    .maybeSingle();

  if (!tree || tree.owner_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Soft delete so financial/ledger records are never lost
  await admin
    .from("trees")
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq("id", tree.id)
    .eq("owner_id", user.id);

  await logAuditEvent({
    actorId: user.id,
    actorEmail: user.email ?? null,
    actorRole: "owner",
    action: "tree_soft_deleted",
    targetType: "tree",
    targetId: tree.id,
  });

  return NextResponse.json({ ok: true });
}
