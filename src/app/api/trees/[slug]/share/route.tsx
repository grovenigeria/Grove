import { NextRequest } from "next/server";
import sharp from "sharp";
import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import {
  SHARE_CARD_ACCENTS,
  renderGenericGroveShareCard,
  renderTreeShareCard,
  type ShareCardFormat,
} from "@/lib/share-card";
import type {
  PublicGift,
  PublicTreePayload,
  ShareCardAccent,
  ShareCardTemplate,
} from "@/lib/types";

function buildSimulatedDemoPayload(
  base: PublicTreePayload,
  boxCount: number
): PublicTreePayload {
  if (boxCount <= 0) {
    return {
      ...base,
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
    gifts,
    giftCount: gifts.length,
    totalBoxes: boxCount,
  };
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

  if (simBanned) {
    return renderGenericGroveShareCard(format);
  }

  let payload =
    slug.toLowerCase() === "demo"
      ? DEMO_TREE_PAYLOAD
      : await getPublicTreePayload(slug);

  if (!payload || !payload.tree.is_active || payload.tree.is_frozen) {
    return renderGenericGroveShareCard(format);
  }

  const topGifterHandle: string | null = null;

  if (simBoxesRaw !== null) {
    const parsedBoxes = Math.max(0, Number(simBoxesRaw) || 0);
    payload = buildSimulatedDemoPayload(payload, parsedBoxes);
  }

  const tplParam = req.nextUrl.searchParams.get("template");
  const templateOverride: ShareCardTemplate | null =
    tplParam === "blocks" || tplParam === "photo" ? tplParam : null;
  const accentParam = req.nextUrl.searchParams.get("accent");
  const accentOverride: ShareCardAccent | null =
    accentParam && accentParam in SHARE_CARD_ACCENTS
      ? (accentParam as ShareCardAccent)
      : null;
  const captionParam = req.nextUrl.searchParams.get("caption");
  const captionOverride =
    captionParam !== null ? captionParam.slice(0, 60) : undefined;
  const kindParam = allowSim ? req.nextUrl.searchParams.get("kind") : null;
  if (kindParam === "gift" || kindParam === "support" || kindParam === "fundraiser") {
    payload = {
      ...payload,
      ownerDisplayName: "Zayd",
      totalBoxes: 1,
      totalRaisedKobo: kindParam === "fundraiser" ? 38000000 : payload.totalRaisedKobo,
      tree: {
        ...payload.tree,
        slug: "zayd",
        kind: kindParam,
        goal_amount_kobo: kindParam === "fundraiser" ? 100000000 : payload.tree.goal_amount_kobo,
        deadline_at:
          kindParam === "fundraiser"
            ? new Date(Date.now() + 12 * 86_400_000).toISOString()
            : payload.tree.deadline_at,
        is_amounts_public: kindParam === "fundraiser" ? true : payload.tree.is_amounts_public,
      },
    };
  }

  const imgRes = await renderTreeShareCard({
    payload,
    format,
    topGifterHandle,
    templateOverride,
    accentOverride,
    captionOverride,
  });

  const wRaw = req.nextUrl.searchParams.get("w");
  const allowedWidth = wRaw === "360" ? 360 : wRaw === "720" ? 720 : null;
  if (allowedWidth !== null) {
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const resized = await sharp(buf)
      .resize(allowedWidth)
      .png({ quality: 80 })
      .toBuffer();
    const headers = new Headers(imgRes.headers);
    headers.set("Content-Type", "image/png");
    headers.set("Content-Length", String(resized.byteLength));
    return new Response(new Uint8Array(resized), { status: 200, headers });
  }

  return imgRes;
}
