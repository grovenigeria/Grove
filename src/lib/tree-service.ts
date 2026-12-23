import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMaxBoxesPerGift } from "@/lib/env";
import type { PublicGift, PublicTreePayload, TreeRecord } from "@/lib/types";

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
    mode: treeData.mode === "tiers" ? "tiers" : "boxes",
    box_price_kobo: Number(treeData.box_price_kobo || 100000),
    max_boxes_per_gift: Number(treeData.max_boxes_per_gift || getMaxBoxesPerGift()),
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
        "id, tree_id, tier_id, giver_name, is_anonymous, message, ornament_type, quantity, slot_index, is_hidden, created_at, amount_kobo"
      )
      .eq("tree_id", tree.id)
      .eq("status", "confirmed")
      .eq("is_hidden", false)
      .order("slot_index", { ascending: true }),
    admin
      .from("users")
      .select("display_name, email")
      .eq("id", tree.owner_id)
      .maybeSingle(),
  ]);

  const rawGifts = giftsRes.data ?? [];
  const showAmounts = Boolean(tree.is_amounts_public || isOwner);

  const totalRaisedKobo = showAmounts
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
    ...(showAmounts ? { amount_kobo: g.amount_kobo } : {}),
  }));

  const ownerDisplayName =
    ownerRes.data?.display_name ||
    ownerRes.data?.email?.split("@")[0] ||
    "Grove Host";

  return {
    tree,
    ownerDisplayName,
    tiers: tiersRes.data ?? [],
    gifts,
    totalRaisedKobo,
    giftCount: gifts.length,
    totalBoxes,
    isOwner,
  };
}
