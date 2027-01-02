import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMaxBoxesPerGift } from "@/lib/env";
import type { PublicGift, PublicTreePayload, PublicWallMessage, TreeRecord } from "@/lib/types";

/**
 * Resolves the public-facing owner name without ever deriving it from email.
 * Also scrubs legacy DB display_name values that were previously auto-filled from an email prefix.
 */
export function resolvePublicOwnerName(params: {
  displayName?: string | null;
  username?: string | null;
  email?: string | null;
  treeTitle?: string | null;
  treeSlug: string;
}): string {
  const rawDisplay = (params.displayName || "").trim();
  const username = (params.username || "").trim();
  const treeTitle = (params.treeTitle || "").trim();
  const atIdx = (params.email || "").indexOf("@");
  const emailLocal = atIdx > 0 ? params.email!.slice(0, atIdx).trim().toLowerCase() : "";

  const isStaleEmailPrefix =
    Boolean(rawDisplay) &&
    Boolean(emailLocal) &&
    rawDisplay.toLowerCase() === emailLocal &&
    rawDisplay.toLowerCase() !== username.toLowerCase() &&
    rawDisplay.toLowerCase() !== params.treeSlug.trim().toLowerCase();

  if (rawDisplay && !isStaleEmailPrefix) {
    return rawDisplay;
  }
  if (username) {
    return username.charAt(0).toUpperCase() + username.slice(1);
  }
  if (treeTitle) {
    return treeTitle;
  }
  return params.treeSlug.charAt(0).toUpperCase() + params.treeSlug.slice(1);
}

export async function getPublicTreePayload(
  slug: string
): Promise<PublicTreePayload | null> {
  if (slug.toLowerCase() === "demo") {
    return null;
  }
  const admin = createAdminClient();
  if (!admin) return null;

  const { data: activeTreeData } = await admin
    .from("trees")
    .select("*")
    .eq("slug", slug.toLowerCase())
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  let treeData = activeTreeData;
  if (!treeData) {
    const { data: endedTreeData } = await admin
      .from("trees")
      .select("*")
      .eq("slug", slug.toLowerCase())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    treeData = endedTreeData;
  }

  if (!treeData) return null;
  const tree = {
    ...treeData,
    kind: treeData.kind === "support" || treeData.kind === "fundraiser" ? treeData.kind : "gift",
    mode: treeData.mode === "tiers" ? "tiers" : "boxes",
    box_price_kobo: Number(treeData.box_price_kobo || 100000),
    max_boxes_per_gift: Number(treeData.max_boxes_per_gift || getMaxBoxesPerGift()),
    item_name: treeData.item_name || "Gift box",
    item_icon: treeData.item_icon || "gift",
    quick_picks: Array.isArray(treeData.quick_picks) ? treeData.quick_picks : [1, 3, 5, 10],
    allow_custom_amount: Boolean(treeData.allow_custom_amount),
    ask_contributor_name: treeData.ask_contributor_name === "required" ? "required" : "optional",
    show_public_wall: Boolean(treeData.show_public_wall),
    show_goal_progress: Boolean(treeData.show_goal_progress),
  } as TreeRecord;

  let isOwner = false;
  try {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isOwner = Boolean(user && user.id === tree.owner_id);
    }
  } catch {
    isOwner = false;
  }

  const [tiersRes, giftsRes, ownerRes] = await Promise.all([
    admin
      .from("gift_tiers")
      .select("id, tree_id, label, amount_kobo, ornament_type, sort_order")
      .eq("tree_id", tree.id)
      .order("sort_order", { ascending: true }),
    admin
      .from("gifts")
      .select(
        "id, tree_id, tier_id, giver_name, is_anonymous, message, ornament_type, quantity, slot_index, is_hidden, is_public_supporter, wall_approved, created_at, amount_kobo"
      )
      .eq("tree_id", tree.id)
      .eq("status", "confirmed")
      .eq("is_hidden", false)
      .order("slot_index", { ascending: true }),
    admin
      .from("users")
      .select("display_name, username, email")
      .eq("id", tree.owner_id)
      .maybeSingle(),
  ]);

  const rawGifts = giftsRes.data ?? [];
  const showGiftAmounts = Boolean(tree.is_amounts_public || isOwner);
  const showGoalTotal = Boolean(
    showGiftAmounts || (tree.kind === "fundraiser" && tree.show_goal_progress)
  );

  const totalRaisedKobo = showGoalTotal
    ? rawGifts.reduce((sum, g) => sum + Number(g.amount_kobo || 0), 0)
    : null;

  const totalBoxes = rawGifts.reduce((sum, g) => sum + Number(g.quantity || 1), 0);

  // Strip amount_kobo server-side unless is_amounts_public or viewer is owner
  const gifts: PublicGift[] = rawGifts.map((g) => ({
    id: g.id,
    tree_id: g.tree_id,
    tier_id: g.tier_id,
    giver_name: g.is_anonymous ? "Anonymous" : g.giver_name,
    is_anonymous: g.is_anonymous,
    message: g.message,
    ornament_type: g.ornament_type,
    quantity: Number(g.quantity || 1),
    slot_index: g.slot_index,
    is_hidden: g.is_hidden,
    created_at: g.created_at,
    ...(showGiftAmounts ? { amount_kobo: g.amount_kobo } : {}),
  }));

  // Public wall of supporters: off by default, shows only owner-approved + contributor-opted-in messages, never amounts
  const wallMessages: PublicWallMessage[] = tree.show_public_wall
    ? rawGifts
        .filter(
          (g) =>
            !g.is_anonymous &&
            Boolean(g.is_public_supporter) &&
            Boolean(g.wall_approved) &&
            Boolean(g.message && g.message.trim().length > 0)
        )
        .map((g) => ({
          id: g.id,
          giver_name: g.giver_name,
          message: String(g.message),
          created_at: g.created_at,
        }))
        .reverse()
    : [];

  const ownerDisplayName = resolvePublicOwnerName({
    displayName: ownerRes.data?.display_name,
    username: ownerRes.data?.username,
    email: ownerRes.data?.email,
    treeTitle: tree.title,
    treeSlug: tree.slug,
  });

  return {
    tree,
    ownerDisplayName,
    tiers: tiersRes.data ?? [],
    gifts,
    wallMessages,
    totalRaisedKobo,
    giftCount: gifts.length,
    totalBoxes,
    isOwner,
  };
}
