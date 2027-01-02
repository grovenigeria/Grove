import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeUserText } from "@/lib/security";
import {
  getMaxBoxesPerGift,
  getMaxUnitPriceKobo,
  getMinCustomAmountNaira,
  getMinPayoutKobo,
  getMinUnitPriceKobo,
} from "@/lib/env";
import { isValidItemIcon, normalizeQuickPicks } from "@/lib/tree-config";
import { computeOwnerAvailableBalanceKobo, getGiftOwnerReceivesKobo } from "@/lib/owner-balance";
import { isBlockedSlugOrTitle } from "@/lib/blocklist";
import { verifySameOrigin } from "@/lib/csrf";
import { logAuditEvent } from "@/lib/logger";
import { verifyAndConfirmGift } from "@/lib/gift-verify";
import { rateLimitSliding } from "@/lib/rate-limit";

const patchTreeSchema = z
  .object({
    action: z
      .enum([
        "update_tree",
        "toggle_gift_hidden",
        "toggle_wall_approved",
        "recheck_gift",
      ])
      .default("update_tree"),
    display_name: z.string().max(40).nullable().optional(),
    title: z.string().min(3).max(60).optional(),
    kind: z.enum(["gift", "support", "fundraiser"]).optional(),
    description: z.string().max(500).nullable().optional(),
    item_name: z.string().min(1).max(30).optional(),
    item_icon: z.string().max(24).optional(),
    box_price_kobo: z.number().int().optional(),
    quick_picks: z.array(z.number().int().min(1)).min(1).max(6).optional(),
    allow_custom_amount: z.boolean().optional(),
    deadline_at: z.string().datetime().nullable().optional(),
    cta_label: z.string().max(40).nullable().optional(),
    thank_you_message: z.string().max(240).nullable().optional(),
    ask_contributor_name: z.enum(["optional", "required"]).optional(),
    show_public_wall: z.boolean().optional(),
    show_goal_progress: z.boolean().optional(),
    cover_image_url: z.string().url().max(500).nullable().optional(),
    avatar_url: z.string().url().max(500).nullable().optional(),
    is_amounts_public: z.boolean().optional(),
    show_on_leaderboard: z.boolean().optional(),
    card_template: z.enum(["blocks", "photo"]).optional(),
    card_accent: z.enum(["forest", "plum", "ocean", "charcoal"]).optional(),
    card_caption: z.string().max(60).nullable().optional(),
    is_active: z.boolean().optional(),
    goal_amount_kobo: z.number().int().min(100000).nullable().optional(),
    max_boxes_per_gift: z.number().int().min(1).optional(),
    giftId: z.string().uuid().optional(),
    isHidden: z.boolean().optional(),
    wallApproved: z.boolean().optional(),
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
      .in("status", ["confirmed", "pending"])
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
  const confirmedGifts = gifts.filter((g) => g.status === "confirmed");
  const totalRaisedKobo = confirmedGifts.reduce(
    (acc, g) => acc + getGiftOwnerReceivesKobo(g),
    0
  );
  const totalFeesKobo = confirmedGifts.reduce(
    (acc, g) => acc + Number(g.fee_kobo || 0),
    0
  );
  const totalBoxes = confirmedGifts.reduce(
    (acc, g) => acc + Number(g.quantity || 1),
    0
  );

  const payouts = payoutsRes.data ?? [];
  const ledgerRows = ledgerRes.data ?? [];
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
      : computeOwnerAvailableBalanceKobo(confirmedGifts, payouts);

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
      giftCount: confirmedGifts.length,
      minPayoutKobo: getMinPayoutKobo(),
      minUnitPriceKobo: getMinUnitPriceKobo(),
      maxUnitPriceKobo: getMaxUnitPriceKobo(),
      minCustomAmountNaira: getMinCustomAmountNaira(),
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
    .select("id, owner_id, kind, description")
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

  if (data.action === "toggle_wall_approved" && data.giftId) {
    await admin
      .from("gifts")
      .update({ wall_approved: Boolean(data.wallApproved) })
      .eq("id", data.giftId)
      .eq("tree_id", tree.id)
      .eq("is_public_supporter", true);

    return NextResponse.json({ ok: true });
  }

  if (data.action === "recheck_gift" && data.giftId) {
    const { data: giftRow } = await admin
      .from("gifts")
      .select(
        "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, ip_hash"
      )
      .eq("id", data.giftId)
      .eq("tree_id", tree.id)
      .maybeSingle();
    if (!giftRow) {
      return NextResponse.json({ error: "Gift not found" }, { status: 404 });
    }
    const rl = await rateLimitSliding(`gifts:velv_verify:${giftRow.id}`, 1, 10);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Please wait a few seconds before checking again." },
        { status: 429 }
      );
    }
    const outcome = await verifyAndConfirmGift({
      admin,
      gift: giftRow,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
      auditAction: "gift_rechecked_owner",
      auditPath: `/api/trees/${slug}/owner`,
    });
    return NextResponse.json({
      ok: true,
      verified: outcome.verified,
      status: outcome.status,
    });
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

  const nextKind = data.kind ?? (tree.kind as string | undefined) ?? "gift";
  const nextDescription =
    data.description !== undefined
      ? data.description
        ? sanitizeUserText(data.description, 500)
        : null
      : (tree.description as string | null | undefined) ?? null;

  if (
    (nextKind === "support" || nextKind === "fundraiser") &&
    (!nextDescription || nextDescription.length < 40)
  ) {
    return NextResponse.json(
      {
        error:
          "Support and fundraiser pages require a description of at least 40 characters.",
      },
      { status: 400 }
    );
  }

  if (data.kind !== undefined) {
    updateFields.kind = data.kind;
  }
  if (data.description !== undefined) {
    updateFields.description = nextDescription;
  }
  if (typeof data.item_name === "string") {
    const cleanItem = sanitizeUserText(data.item_name, 30);
    if (!cleanItem) {
      return NextResponse.json({ error: "Item name cannot be empty." }, { status: 400 });
    }
    updateFields.item_name = cleanItem;
  }
  if (typeof data.item_icon === "string") {
    if (!isValidItemIcon(data.item_icon)) {
      return NextResponse.json({ error: "Invalid item icon." }, { status: 400 });
    }
    updateFields.item_icon = data.item_icon;
  }
  if (typeof data.box_price_kobo === "number") {
    const minUnit = getMinUnitPriceKobo();
    const maxUnit = getMaxUnitPriceKobo();
    if (data.box_price_kobo < minUnit || data.box_price_kobo > maxUnit) {
      return NextResponse.json(
        {
          error: `Unit price must be between ₦${(minUnit / 100).toLocaleString()} and ₦${(maxUnit / 100).toLocaleString()}.`,
        },
        { status: 400 }
      );
    }
    updateFields.box_price_kobo = data.box_price_kobo;
  }
  if (Array.isArray(data.quick_picks)) {
    updateFields.quick_picks = normalizeQuickPicks(
      data.quick_picks,
      getMaxBoxesPerGift()
    );
  }
  if (typeof data.allow_custom_amount === "boolean") {
    updateFields.allow_custom_amount = data.allow_custom_amount;
  }
  if (data.deadline_at !== undefined) {
    updateFields.deadline_at = data.deadline_at;
  }
  if (data.cta_label !== undefined) {
    updateFields.cta_label = data.cta_label
      ? sanitizeUserText(data.cta_label, 40)
      : null;
  }
  if (data.thank_you_message !== undefined) {
    updateFields.thank_you_message = data.thank_you_message
      ? sanitizeUserText(data.thank_you_message, 240)
      : null;
  }
  if (data.ask_contributor_name !== undefined) {
    updateFields.ask_contributor_name = data.ask_contributor_name;
  }
  if (typeof data.show_public_wall === "boolean") {
    updateFields.show_public_wall = data.show_public_wall;
  }
  if (typeof data.show_goal_progress === "boolean") {
    updateFields.show_goal_progress = data.show_goal_progress;
  }
  if (data.cover_image_url !== undefined) {
    updateFields.cover_image_url = data.cover_image_url;
  }
  if (data.avatar_url !== undefined) {
    updateFields.avatar_url = data.avatar_url;
  }
  if (typeof data.is_amounts_public === "boolean") {
    updateFields.is_amounts_public = data.is_amounts_public;
  }
  if (typeof data.show_on_leaderboard === "boolean") {
    updateFields.show_on_leaderboard = data.show_on_leaderboard;
  }
  if (data.card_template !== undefined) {
    updateFields.card_template = data.card_template;
  }
  if (data.card_accent !== undefined) {
    updateFields.card_accent = data.card_accent;
  }
  if (data.card_caption !== undefined) {
    updateFields.card_caption = data.card_caption
      ? sanitizeUserText(data.card_caption, 60)
      : null;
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

  let savedDisplayName: string | undefined;
  if (data.display_name !== undefined) {
    const cleanName = data.display_name
      ? sanitizeUserText(data.display_name, 40)
      : null;
    const { error: userErr } = await admin
      .from("users")
      .update({ display_name: cleanName })
      .eq("id", user.id);
    if (userErr) {
      return NextResponse.json(
        { error: userErr.message || "Could not update display name." },
        { status: 400 }
      );
    }
    savedDisplayName = cleanName ?? "";
  }

  let updatedTree = tree;
  if (Object.keys(updateFields).length > 0) {
    const { data: savedTree, error: updateErr } = await admin
      .from("trees")
      .update(updateFields)
      .eq("id", tree.id)
      .select("*")
      .single();
    if (updateErr || !savedTree) {
      logAuditEvent({
        actorId: user.id,
        actorEmail: user.email ?? null,
        actorRole: "owner",
        action: "tree_update_failed",
        targetType: "tree",
        targetId: tree.id,
        metadata: { code: updateErr?.code, message: updateErr?.message },
      }).catch(() => {});
      return NextResponse.json(
        { error: updateErr?.message || "Could not save tree settings." },
        { status: 400 }
      );
    }
    updatedTree = savedTree;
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

  revalidatePath("/dashboard");
  revalidatePath("/leaderboard");
  revalidatePath(`/${slug}`);
  revalidatePath(`/${slug}/opengraph-image`);
  revalidatePath(`/api/trees/${slug}/share`);

  return NextResponse.json({
    ok: true,
    tree: updatedTree,
    ...(savedDisplayName !== undefined ? { display_name: savedDisplayName } : {}),
  });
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
      : Math.max(0, totalRaisedKobo - paidOrPendingKobo);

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
