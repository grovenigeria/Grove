import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import {
  renderGenericGroveShareCard,
  renderTreeShareCard,
  type ShareCardFormat,
} from "@/lib/share-card";
import type { PublicGift, PublicTreePayload } from "@/lib/types";

function buildSimulatedDemoPayload(
  base: PublicTreePayload,
  boxCount: number,
  includeWishes: boolean
): PublicTreePayload {
  if (boxCount <= 0) {
    return {
      ...base,
      tree: { ...base.tree, include_wishes_on_share: includeWishes },
      gifts: [],
      giftCount: 0,
      totalBoxes: 0,
    };
  }
  const ornamentCount = Math.min(60, Math.max(1, Math.ceil(boxCount / 5)));
  const avgQty = Math.max(1, Math.floor(boxCount / ornamentCount));
  const sampleWishes = [
    { name: "Tunde", msg: "Congratulations Ma! Your content inspires me every day!" },
    { name: "Funmi", msg: "So happy to drop a gift box! Keep growing!" },
    { name: "Amaka", msg: "Thank you for everything you do for us." },
    { name: "Chidi", msg: "Rooting for you always!" },
  ];
  const baseTs = Date.parse("2026-12-20T12:00:00.000Z");
  const gifts: PublicGift[] = Array.from({ length: ornamentCount }).map((_, idx) => {
    const sample = sampleWishes[idx % sampleWishes.length];
    return {
      id: `sim-share-${idx}`,
      tree_id: base.tree.id,
      tier_id: null,
      giver_name: sample.name,
      is_anonymous: false,
      message: sample.msg,
      ornament_type: "leaf",
      quantity:
        idx === 0 ? Math.max(1, boxCount - avgQty * (ornamentCount - 1)) : avgQty,
      slot_index: idx,
      is_hidden: false,
      created_at: new Date(baseTs - idx * 60_000).toISOString(),
    };
  });

  return {
    ...base,
    tree: { ...base.tree, include_wishes_on_share: includeWishes },
    gifts,
    giftCount: gifts.length,
    totalBoxes: boxCount,
  };
}

async function getTopOptedInGifter(treeId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.rpc("get_tree_top_gifters", {
    p_tree_id: treeId,
    p_limit: 1,
    p_offset: 0,
  });
  if (Array.isArray(data) && data[0]?.display_name) {
    return `@${String(data[0].display_name).replace(/^@/, "")}`;
  }
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const fmtParam = req.nextUrl.searchParams.get("format");
  const format: ShareCardFormat =
    fmtParam === "story" || fmtParam === "square" ? fmtParam : "og";

  // Test overrides for Playwright verification (only in non-prod or when mock payments is enabled)
  const allowSim =
    process.env.NODE_ENV !== "production" ||
    process.env.MOCK_PAYMENTS === "true";
  const simBoxesRaw = allowSim ? req.nextUrl.searchParams.get("simBoxes") : null;
  const simBanned = allowSim && req.nextUrl.searchParams.get("simBanned") === "1";
  const simWishes = allowSim && req.nextUrl.searchParams.get("simWishes") === "1";

  if (simBanned) {
    return renderGenericGroveShareCard(format);
  }

  let payload =
    slug.toLowerCase() === "demo"
      ? {
          ...DEMO_TREE_PAYLOAD,
          tree: { ...DEMO_TREE_PAYLOAD.tree, include_wishes_on_share: true },
        }
      : await getPublicTreePayload(slug);

  if (!payload || !payload.tree.is_active || payload.tree.is_frozen) {
    return renderGenericGroveShareCard(format);
  }

  let topGifterHandle: string | null = null;
  if (slug.toLowerCase() === "demo") {
    topGifterHandle = "@KEMI_O";
  } else {
    topGifterHandle = await getTopOptedInGifter(payload.tree.id);
  }

  if (simBoxesRaw !== null) {
    const parsedBoxes = Math.max(0, Number(simBoxesRaw) || 0);
    payload = buildSimulatedDemoPayload(
      payload,
      parsedBoxes,
      simWishes || Boolean(payload.tree.include_wishes_on_share)
    );
    if (parsedBoxes === 0) {
      topGifterHandle = null;
    }
  }

  return renderTreeShareCard({
    payload,
    format,
    topGifterHandle,
  });
}
