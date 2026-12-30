import { readFileSync } from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import {
  getGrowthStage,
  getGroveSaplingCount,
  getNextGrowthStage,
} from "@/lib/growth";
import { computeDeterministicOrnamentPlacements } from "@/lib/tree-placement";
import type { PublicGift, PublicTreePayload, TreeKind, TreePurpose } from "@/lib/types";
import { resolveTreeCta } from "@/lib/tree-config";

export type ShareCardFormat = "og" | "story" | "square";

export const SHARE_CARD_FORMATS: Record<
  ShareCardFormat,
  { width: number; height: number }
> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

const KIND_BADGES: Record<TreeKind, string> = {
  gift: "GIFT GROVE",
  support: "SUPPORT GROVE",
  fundraiser: "FUNDRAISER GROVE",
};

const KIND_FALLBACK_WISH: Record<TreeKind, { empty: string; nonEmpty: string }> = {
  gift: {
    empty: "Be the first to drop a gift box",
    nonEmpty: "Drop a gift box & leave a note",
  },
  support: {
    empty: "Be the first to show support",
    nonEmpty: "Support & leave a note",
  },
  fundraiser: {
    empty: "Be the first to contribute",
    nonEmpty: "Contribute & leave a note",
  },
};

const PURPOSE_BADGES: Record<TreePurpose, string> = {
  thank: "THANK-YOU GROVE",
  creator: "CREATOR GROVE",
  group: "GROUP GROVE",
  wedding: "WEDDING GROVE",
  festive: "CELEBRATION GROVE",
  graduation: "GRADUATION GROVE",
  other: "GIFT GROVE",
};

let cachedFonts: {
  caprasimo: Buffer;
  figtree: Buffer;
  gochi: Buffer;
} | null = null;

const pngDataUriCache = new Map<string, string>();

function getLocalFonts() {
  if (!cachedFonts) {
    const assetsDir = path.join(process.cwd(), "src", "assets");
    cachedFonts = {
      caprasimo: readFileSync(path.join(assetsDir, "Caprasimo-Regular.ttf")),
      figtree: readFileSync(path.join(assetsDir, "Figtree-Bold.woff")),
      gochi: readFileSync(path.join(assetsDir, "GochiHand-Regular.ttf")),
    };
  }
  return cachedFonts;
}

async function getPngDataUri(relPath: string, resizeW?: number): Promise<string> {
  const key = `${relPath}:${resizeW ?? "orig"}`;
  const existing = pngDataUriCache.get(key);
  if (existing) return existing;
  const fullPath = path.join(process.cwd(), "public", relPath);
  let pipeline = sharp(fullPath);
  if (resizeW) {
    pipeline = pipeline.resize({ width: resizeW, withoutEnlargement: true });
  }
  const pngBuf = await pipeline.png({ compressionLevel: 9 }).toBuffer();
  const uri = `data:image/png;base64,${pngBuf.toString("base64")}`;
  pngDataUriCache.set(key, uri);
  return uri;
}

export function formatBoxCount(n: number): string {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (n >= 100_000) {
    return `${Math.round(n / 1000)}K`;
  }
  return n.toLocaleString("en-US");
}

export function sanitizeWishForShareCard(raw: string): string {
  const cleaned = raw
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/(\+?\d[\d\s\-()]{6,}\d)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= 78) return cleaned;
  return `${cleaned.slice(0, 75).trimEnd()}…`;
}

export function extractShareWishes(
  gifts: PublicGift[],
  includeWishes: boolean
): Array<{ text: string; author: string }> {
  if (!includeWishes) return [];
  const eligible = [...gifts]
    .filter(
      (g) =>
        !g.is_hidden &&
        !g.is_anonymous &&
        typeof g.message === "string" &&
        g.message.trim().length > 0
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  const out: Array<{ text: string; author: string }> = [];
  for (const g of eligible) {
    const text = sanitizeWishForShareCard(g.message!);
    if (!text) continue;
    const author = (g.giver_name || "Friend").slice(0, 22);
    out.push({ text, author });
    if (out.length === 2) break;
  }
  return out;
}

function getTitleFontSize(title: string, baseSize: number): number {
  if (title.length > 36) return Math.round(baseSize * 0.72);
  if (title.length > 26) return Math.round(baseSize * 0.84);
  return baseSize;
}

function GroveWordmark({ fontSize = 44 }: { fontSize?: number }) {
  const ornSize = Math.round(fontSize * 0.74);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        fontFamily: "Caprasimo",
        fontSize: `${fontSize}px`,
        lineHeight: 1,
        color: "#FFF6E5",
        letterSpacing: "-0.02em",
      }}
    >
      <span>Gr</span>
      <svg
        width={ornSize}
        height={Math.round(ornSize * 1.25)}
        viewBox="0 0 36 45"
        style={{ marginLeft: "1px", marginRight: "1px", marginTop: "-8px" }}
      >
        <path
          d="M18 0 C17 5, 19 8, 18 11"
          stroke="#111111"
          strokeWidth="2.4"
          fill="none"
        />
        <rect
          x="13.5"
          y="10"
          width="9"
          height="5"
          rx="2"
          fill="#E8B4A0"
          stroke="#111111"
          strokeWidth="2"
        />
        <circle
          cx="18"
          cy="27"
          r="12.5"
          fill="#FF6B35"
          stroke="#111111"
          strokeWidth="2.5"
        />
        <path
          d="M12.5 22 C13.5 19, 16 18, 18 18.5"
          stroke="#FFF6E5"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <span>ve</span>
    </div>
  );
}

function LeafSprigSvg({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <path
        d="M10 42 C14 28, 24 16, 38 8"
        stroke="#111111"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M17 31 C9 29, 8 20, 18 20 C21 20, 22 27, 17 31 Z"
        fill="#7BD389"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <path
        d="M22 24 C24 15, 33 15, 32 24 C31 28, 24 27, 22 24 Z"
        fill="#7BD389"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <path
        d="M29 17 C27 9, 36 6, 40 13 C41 16, 34 19, 29 17 Z"
        fill="#7BD389"
        stroke="#111111"
        strokeWidth="2.2"
      />
    </svg>
  );
}

function GiftBoxIllustrationSvg({ size = 76 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none">
      <rect
        x="14"
        y="30"
        width="52"
        height="40"
        rx="6"
        fill="#FFE27A"
        stroke="#111111"
        strokeWidth="3"
      />
      <rect
        x="10"
        y="22"
        width="60"
        height="12"
        rx="4"
        fill="#FFE27A"
        stroke="#111111"
        strokeWidth="3"
      />
      <rect
        x="34"
        y="22"
        width="12"
        height="48"
        fill="#FF6B35"
        stroke="#111111"
        strokeWidth="2.6"
      />
      <path
        d="M40 22 C33 11, 20 12, 24 20 C27 23, 35 22, 40 22 Z"
        fill="#FF6B35"
        stroke="#111111"
        strokeWidth="2.6"
      />
      <path
        d="M40 22 C47 11, 60 12, 56 20 C53 23, 45 22, 40 22 Z"
        fill="#FF6B35"
        stroke="#111111"
        strokeWidth="2.6"
      />
    </svg>
  );
}

function ClothespinSvg() {
  return (
    <svg width="24" height="44" viewBox="0 0 24 44" fill="none">
      <rect
        x="6"
        y="2"
        width="12"
        height="40"
        rx="3"
        fill="#D6A87C"
        stroke="#111111"
        strokeWidth="2.4"
      />
      <line x1="6" y1="20" x2="18" y2="20" stroke="#111111" strokeWidth="2.2" />
      <circle cx="12" cy="30" r="2.2" fill="#111111" />
    </svg>
  );
}

function TreeVisualBox({
  stageDataUri,
  ornUris,
  visibleGifts,
  placements,
  boxW,
  boxH,
  ornSize,
  topGifter,
  badgePosition,
}: {
  stageDataUri: string;
  ornUris: string[];
  visibleGifts: PublicGift[];
  placements: ReturnType<typeof computeDeterministicOrnamentPlacements>;
  boxW: number;
  boxH: number;
  ornSize: number;
  topGifter: string | null;
  badgePosition?: "left" | "right" | "bottom";
}) {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: `${boxW}px`,
        height: `${boxH}px`,
        borderRadius: "24px",
        overflow: "hidden",
        border: "3.5px solid #111111",
        boxShadow: "6px 6px 0px #111111",
        backgroundColor: "#FFF6E5",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={stageDataUri}
        alt=""
        width={boxW}
        height={boxH}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      {visibleGifts.map((gift, idx) => {
        const slot = gift.slot_index ?? idx;
        const pos = placements.get(slot);
        if (!pos) return null;
        const ornSrc = ornUris[pos.ornamentNumber - 1];
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={gift.id}
            src={ornSrc}
            alt=""
            width={ornSize}
            height={ornSize}
            style={{
              position: "absolute",
              left: `${Math.round((pos.xPct / 100) * boxW - ornSize / 2)}px`,
              top: `${Math.round((pos.yPct / 100) * boxH - ornSize / 2)}px`,
            }}
          />
        );
      })}
      {topGifter && badgePosition && (
        <div
          style={{
            position: "absolute",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            bottom: "18px",
            ...(badgePosition === "left"
              ? { left: "18px", transform: "rotate(-3deg)" }
              : badgePosition === "right"
                ? { right: "18px", transform: "rotate(-2deg)" }
                : { left: "50%", transform: "translateX(-50%) rotate(-1.5deg)" }),
            backgroundColor: "#FFE27A",
            border: "3px solid #111111",
            borderRadius: "14px",
            boxShadow: "4px 4px 0px #111111",
            padding: "8px 16px",
            fontFamily: "Figtree",
            fontWeight: 700,
            fontSize: "20px",
            color: "#111111",
          }}
        >
          <span>{`TOP GIFTER: ${topGifter}`}</span>
          <LeafSprigSvg size={22} />
        </div>
      )}
    </div>
  );
}

export async function renderGenericGroveShareCard(
  format: ShareCardFormat
): Promise<ImageResponse> {
  const { width, height } = SHARE_CARD_FORMATS[format];
  const fonts = getLocalFonts();
  const treeUri = await getPngDataUri("tree/stage-5.webp", 700);
  const isVertical = format !== "og";
  const boxW = format === "og" ? 420 : format === "square" ? 460 : 760;
  const boxH = format === "og" ? 480 : format === "square" ? 460 : 760;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: isVertical ? "column" : "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#12372A",
          padding: format === "story" ? "100px 72px" : "60px 64px",
          color: "#FFF6E5",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            width: isVertical ? "100%" : "600px",
          }}
        >
          <GroveWordmark fontSize={54} />
          <div
            style={{
              fontFamily: "Caprasimo",
              fontSize: format === "story" ? "64px" : "48px",
              lineHeight: 1.08,
              color: "#FFF6E5",
            }}
          >
            Collect gifts, donations and contributions with one link.
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Figtree",
              fontSize: "28px",
              fontWeight: 700,
              color: "#FFE27A",
            }}
          >
            grove.ng
          </div>
        </div>

        <div
          style={{
            display: "flex",
            width: `${boxW}px`,
            height: `${boxH}px`,
            borderRadius: "28px",
            overflow: "hidden",
            border: "4px solid #111111",
            boxShadow: "6px 6px 0px #111111",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={treeUri}
            alt=""
            width={boxW}
            height={boxH}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      </div>
    ),
    {
      width,
      height,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
      fonts: [
        { name: "Caprasimo", data: fonts.caprasimo, style: "normal", weight: 400 },
        { name: "Figtree", data: fonts.figtree, style: "normal", weight: 700 },
        { name: "Gochi Hand", data: fonts.gochi, style: "normal", weight: 400 },
      ],
    }
  );
}

export async function renderTreeShareCard(params: {
  payload: PublicTreePayload;
  format: ShareCardFormat;
  topGifterHandle: string | null;
}): Promise<ImageResponse> {
  const { payload, format, topGifterHandle } = params;
  const { width, height } = SHARE_CARD_FORMATS[format];
  const fonts = getLocalFonts();

  const stage = getGrowthStage(payload.totalBoxes);
  const nextStage = getNextGrowthStage(payload.totalBoxes);
  const stageBadge = `STAGE ${stage.stageNumber}: ${stage.name}`;
  const treeKind: TreeKind =
    payload.tree.kind === "support" || payload.tree.kind === "fundraiser"
      ? payload.tree.kind
      : "gift";
  const purposeLabel =
    treeKind !== "gift"
      ? KIND_BADGES[treeKind]
      : PURPOSE_BADGES[payload.tree.purpose] ?? "GIFT GROVE";
  const ctaText = resolveTreeCta(treeKind, payload.tree.cta_label).toUpperCase();
  const boxStat = formatBoxCount(payload.totalBoxes);
  const urlPath = `grove.ng/${payload.tree.slug}`;

  const progressPct =
    payload.totalBoxes === 0
      ? 0
      : nextStage
        ? Math.max(6, Math.min(100, Math.round((payload.totalBoxes / nextStage.minBoxes) * 100)))
        : 100;

  const progressRatio = nextStage
    ? `${formatBoxCount(payload.totalBoxes)} / ${formatBoxCount(nextStage.minBoxes)} boxes`
    : `${formatBoxCount(payload.totalBoxes)} boxes · ${getGroveSaplingCount(payload.totalBoxes)} groves`;

  const progressSub = nextStage
    ? `Next stage at ${formatBoxCount(nextStage.minBoxes)} boxes`
    : "Fully grown";

  const progressRemaining =
    payload.totalBoxes === 0
      ? "Plant the first gift box!"
      : nextStage
        ? `${formatBoxCount(Math.max(0, nextStage.minBoxes - payload.totalBoxes))} more to ${nextStage.name}!`
        : "Still growing!";

  const wishes = extractShareWishes(
    payload.gifts,
    Boolean(payload.tree.include_wishes_on_share)
  );
  const fallbackWish =
    payload.totalBoxes === 0
      ? KIND_FALLBACK_WISH[treeKind].empty
      : KIND_FALLBACK_WISH[treeKind].nonEmpty;

  const stageDataUri = await getPngDataUri(`tree/stage-${stage.stageNumber}.webp`, 900);
  const ornUris = await Promise.all(
    [1, 2, 3, 4, 5].map((n) => getPngDataUri(`tree/ornaments/orn-${n}.webp`, 88))
  );

  const visibleGifts = payload.gifts.slice(0, 60);
  const placements = computeDeterministicOrnamentPlacements(
    visibleGifts.map((g, i) => g.slot_index ?? i),
    stage.stageNumber
  );

  const ornamentBucket = Math.floor(payload.totalBoxes / 5);
  const cacheTag = `"${payload.tree.id}-s${stage.stageNumber}-b${ornamentBucket}-w${
    payload.tree.include_wishes_on_share ? 1 : 0
  }-${format}"`;

  const responseHeaders = {
    "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600",
    ETag: cacheTag,
  };

  const fontList = [
    { name: "Caprasimo", data: fonts.caprasimo, style: "normal" as const, weight: 400 as const },
    { name: "Figtree", data: fonts.figtree, style: "normal" as const, weight: 700 as const },
    { name: "Gochi Hand", data: fonts.gochi, style: "normal" as const, weight: 400 as const },
  ];

  // =========================================================================
  // 1. OG LINK PREVIEW (1200 x 630)
  // =========================================================================
  if (format === "og") {
    const titleSize = getTitleFontSize(payload.tree.title, 48);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundColor: "#FFF6E5",
            padding: "20px",
          }}
        >
          <div
            style={{
              display: "flex",
              width: "100%",
              height: "100%",
              backgroundColor: "#FFF6E5",
              border: "4px solid #111111",
              borderRadius: "28px",
              boxShadow: "8px 8px 0px #111111",
              padding: "30px 34px",
              justifyContent: "space-between",
              gap: "28px",
            }}
          >
            {/* Left Column */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                width: "540px",
                height: "100%",
              }}
            >
              {/* Top Grove badge */}
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignSelf: "flex-start",
                    backgroundColor: "#12372A",
                    borderRadius: "16px",
                    border: "3px solid #111111",
                    padding: "10px 18px",
                  }}
                >
                  <GroveWordmark fontSize={36} />
                  <span
                    style={{
                      fontFamily: "Figtree",
                      fontSize: "16px",
                      fontWeight: 700,
                      color: "#FFF6E5",
                      marginTop: "2px",
                    }}
                  >
                    {urlPath}
                  </span>
                </div>

                {/* Title */}
                <div
                  style={{
                    display: "flex",
                    fontFamily: "Caprasimo",
                    fontSize: `${titleSize}px`,
                    lineHeight: 1.04,
                    color: "#111111",
                  }}
                >
                  {payload.tree.title}
                </div>

                {/* Stage + Optional Top Gifter pills */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <div
                    style={{
                      display: "flex",
                      backgroundColor: "#7BD389",
                      border: "2.5px solid #111111",
                      borderRadius: "999px",
                      padding: "6px 16px",
                      fontFamily: "Figtree",
                      fontSize: "17px",
                      fontWeight: 700,
                      color: "#111111",
                    }}
                  >
                    {stageBadge}
                  </div>
                  {topGifterHandle && (
                    <div
                      style={{
                        display: "flex",
                        backgroundColor: "#FFE27A",
                        border: "2.5px solid #111111",
                        borderRadius: "999px",
                        padding: "6px 16px",
                        fontFamily: "Figtree",
                        fontSize: "17px",
                        fontWeight: 700,
                        color: "#111111",
                      }}
                    >
                      {`TOP GIFTER: ${topGifterHandle}`}
                    </div>
                  )}
                </div>
              </div>

              {/* Middle Row: Orange Stat Card + Hanging Wish Tags */}
              <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    width: "240px",
                    backgroundColor: "#FF6B35",
                    border: "3px solid #111111",
                    borderRadius: "18px",
                    boxShadow: "4px 4px 0px #111111",
                    padding: "14px 16px",
                    color: "#111111",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "Caprasimo",
                      fontSize: "44px",
                      lineHeight: 1,
                    }}
                  >
                    {boxStat}
                  </div>
                  <div
                    style={{
                      fontFamily: "Figtree",
                      fontSize: "15px",
                      fontWeight: 700,
                      marginTop: "4px",
                    }}
                  >
                    GIFTS DROPPED
                  </div>
                  <div
                    style={{
                      fontFamily: "Figtree",
                      fontSize: "13px",
                      fontWeight: 700,
                      marginTop: "6px",
                    }}
                  >
                    {progressSub}
                  </div>
                  {/* Progress Bar */}
                  <div
                    style={{
                      display: "flex",
                      width: "100%",
                      height: "12px",
                      backgroundColor: "#FFF6E5",
                      border: "2px solid #111111",
                      borderRadius: "999px",
                      overflow: "hidden",
                      marginTop: "6px",
                    }}
                  >
                    <div
                      style={{
                        width: `${progressPct}%`,
                        height: "100%",
                        backgroundColor: "#12372A",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontFamily: "Figtree",
                      fontSize: "13px",
                      fontWeight: 700,
                      marginTop: "5px",
                    }}
                  >
                    {progressRatio}
                  </div>
                </div>

                {/* Rope + Hanging Wish Tags */}
                <div
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    width: "282px",
                    height: "162px",
                    alignItems: "center",
                  }}
                >
                  <svg
                    width="282"
                    height="24"
                    viewBox="0 0 282 24"
                    style={{ position: "absolute", top: "0px", left: "0px" }}
                  >
                    <path
                      d="M4 6 Q141 24 278 6"
                      stroke="#111111"
                      strokeWidth="5"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <path
                      d="M4 6 Q141 24 278 6"
                      stroke="#C49A6C"
                      strokeWidth="2.5"
                      fill="none"
                      strokeLinecap="round"
                    />
                  </svg>

                  {wishes.length > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        gap: "12px",
                        marginTop: "14px",
                        justifyContent: "center",
                      }}
                    >
                      {wishes.map((w, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            width: "132px",
                            height: "142px",
                            backgroundColor: i === 0 ? "#FFF6E5" : "#FFE27A",
                            border: "2.5px solid #111111",
                            borderRadius: "12px",
                            boxShadow: "3px 3px 0px #111111",
                            padding: "14px 10px 10px",
                            transform: i === 0 ? "rotate(-4deg)" : "rotate(3deg)",
                            fontFamily: "Gochi Hand",
                            color: "#111111",
                          }}
                        >
                          <div style={{ fontSize: "15px", lineHeight: 1.18 }}>{w.text}</div>
                          <div style={{ fontSize: "14px", textAlign: "right" }}>
                            {`— ${w.author}`}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "210px",
                        height: "110px",
                        marginTop: "20px",
                        backgroundColor: "#FFE27A",
                        border: "2.5px solid #111111",
                        borderRadius: "14px",
                        boxShadow: "3px 3px 0px #111111",
                        padding: "12px 14px",
                        transform: "rotate(-2deg)",
                        fontFamily: "Gochi Hand",
                        fontSize: "20px",
                        textAlign: "center",
                        color: "#111111",
                      }}
                    >
                      {fallbackWish}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom CTA Bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "#FF6B35",
                  border: "3px solid #111111",
                  borderRadius: "16px",
                  boxShadow: "4px 4px 0px #111111",
                  padding: "10px 18px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span
                    style={{
                      fontFamily: "Caprasimo",
                      fontSize: "24px",
                      color: "#111111",
                      lineHeight: 1.05,
                    }}
                  >
                    {ctaText}
                  </span>
                  <span
                    style={{
                      fontFamily: "Figtree",
                      fontSize: "15px",
                      fontWeight: 700,
                      color: "#111111",
                    }}
                  >
                    {urlPath}
                  </span>
                </div>
                <LeafSprigSvg size={38} />
              </div>
            </div>

            {/* Right Column: Tree Scene */}
            <TreeVisualBox
              stageDataUri={stageDataUri}
              ornUris={ornUris}
              visibleGifts={visibleGifts}
              placements={placements}
              boxW={516}
              boxH={522}
              ornSize={30}
              topGifter={topGifterHandle}
              badgePosition={topGifterHandle ? "bottom" : undefined}
            />
          </div>
        </div>
      ),
      { width, height, headers: responseHeaders, fonts: fontList }
    );
  }

  // =========================================================================
  // 2. SQUARE CARD (1080 x 1080)
  // =========================================================================
  if (format === "square") {
    const titleSize = getTitleFontSize(payload.tree.title, 54);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundColor: "#FFF6E5",
            padding: "28px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              height: "100%",
              backgroundColor: "#FFF6E5",
              border: "4px solid #111111",
              borderRadius: "28px",
              boxShadow: "8px 8px 0px #111111",
              overflow: "hidden",
              justifyContent: "space-between",
            }}
          >
            {/* Top Forest Header Band */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "#12372A",
                padding: "22px 32px",
                borderBottom: "4px solid #111111",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                <GroveWordmark fontSize={44} />
                <span
                  style={{
                    fontFamily: "Figtree",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#FFF6E5",
                    marginTop: "4px",
                  }}
                >
                  {urlPath}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  backgroundColor: "#558B58",
                  border: "2.5px solid #111111",
                  borderRadius: "999px",
                  padding: "8px 22px",
                  fontFamily: "Figtree",
                  fontSize: "22px",
                  fontWeight: 700,
                  color: "#FFF6E5",
                }}
              >
                {stageBadge}
              </div>
            </div>

            {/* Body */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                padding: "24px 32px 28px",
                justifyContent: "space-between",
              }}
            >
              {/* Title + Purpose Tag */}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "16px",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "Caprasimo",
                      fontSize: `${titleSize}px`,
                      lineHeight: 1.04,
                      color: "#111111",
                    }}
                  >
                    {payload.tree.title}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      backgroundColor: "#FFE27A",
                      border: "2.5px solid #111111",
                      borderRadius: "10px",
                      padding: "6px 16px",
                      fontFamily: "Figtree",
                      fontSize: "18px",
                      fontWeight: 700,
                      color: "#111111",
                    }}
                  >
                    {purposeLabel}
                  </div>
                </div>
                <span
                  style={{
                    fontFamily: "Figtree",
                    fontSize: "21px",
                    fontWeight: 700,
                    color: "#111111",
                  }}
                >
                  {urlPath}
                </span>
              </div>

              {/* Middle Split: Tree Left + Stats/Wishes Right */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "stretch",
                  gap: "24px",
                }}
              >
                <TreeVisualBox
                  stageDataUri={stageDataUri}
                  ornUris={ornUris}
                  visibleGifts={visibleGifts}
                  placements={placements}
                  boxW={510}
                  boxH={500}
                  ornSize={30}
                  topGifter={topGifterHandle}
                  badgePosition={topGifterHandle ? "left" : undefined}
                />

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    width: "420px",
                  }}
                >
                  {/* Orange Stat Card */}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      backgroundColor: "#FF6B35",
                      border: "3px solid #111111",
                      borderRadius: "20px",
                      boxShadow: "5px 5px 0px #111111",
                      padding: "20px 24px",
                      color: "#111111",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: "Caprasimo",
                        fontSize: "58px",
                        lineHeight: 1,
                      }}
                    >
                      {boxStat}
                    </div>
                    <div
                      style={{
                        fontFamily: "Figtree",
                        fontSize: "21px",
                        fontWeight: 700,
                        marginTop: "6px",
                      }}
                    >
                      GIFTS DROPPED
                    </div>
                    <div
                      style={{
                        fontFamily: "Figtree",
                        fontSize: "19px",
                        fontWeight: 700,
                        marginTop: "6px",
                      }}
                    >
                      {progressRatio}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        width: "100%",
                        height: "16px",
                        backgroundColor: "#FFF6E5",
                        border: "2.5px solid #111111",
                        borderRadius: "999px",
                        overflow: "hidden",
                        marginTop: "10px",
                      }}
                    >
                      <div
                        style={{
                          width: `${progressPct}%`,
                          height: "100%",
                          backgroundColor: "#12372A",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontFamily: "Figtree",
                        fontSize: "18px",
                        fontWeight: 700,
                        marginTop: "8px",
                      }}
                    >
                      {progressSub}
                    </div>
                  </div>

                  {/* Hanging Wish Tags */}
                  <div
                    style={{
                      position: "relative",
                      display: "flex",
                      flexDirection: "column",
                      height: "240px",
                      alignItems: "center",
                    }}
                  >
                    <svg
                      width="420"
                      height="32"
                      viewBox="0 0 420 32"
                      style={{ position: "absolute", top: "4px", left: "0px" }}
                    >
                      <path
                        d="M0 8 Q210 34 420 8"
                        stroke="#111111"
                        strokeWidth="6"
                        fill="none"
                      />
                      <path
                        d="M0 8 Q210 34 420 8"
                        stroke="#C49A6C"
                        strokeWidth="3"
                        fill="none"
                      />
                    </svg>

                    {wishes.length > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          gap: "18px",
                          marginTop: "20px",
                          justifyContent: "center",
                        }}
                      >
                        {wishes.map((w, i) => (
                          <div
                            key={i}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                              width: "188px",
                              height: "204px",
                              backgroundColor: i === 0 ? "#FFF6E5" : "#FFE27A",
                              border: "3px solid #111111",
                              borderRadius: "16px",
                              boxShadow: "4px 4px 0px #111111",
                              padding: "18px 14px 14px",
                              transform: i === 0 ? "rotate(-3deg)" : "rotate(3deg)",
                              fontFamily: "Gochi Hand",
                              color: "#111111",
                            }}
                          >
                            <div style={{ fontSize: "20px", lineHeight: 1.18 }}>
                              {w.text}
                            </div>
                            <div style={{ fontSize: "19px", textAlign: "right" }}>
                              {`— ${w.author}`}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "320px",
                          height: "146px",
                          marginTop: "32px",
                          backgroundColor: "#FFE27A",
                          border: "3px solid #111111",
                          borderRadius: "16px",
                          boxShadow: "4px 4px 0px #111111",
                          padding: "16px 20px",
                          transform: "rotate(-2deg)",
                          fontFamily: "Gochi Hand",
                          fontSize: "27px",
                          textAlign: "center",
                          color: "#111111",
                        }}
                      >
                        {fallbackWish}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom CTA Bar */}
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#FF6B35",
                  border: "3.5px solid #111111",
                  borderRadius: "20px",
                  boxShadow: "5px 5px 0px #111111",
                  padding: "16px 28px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "Caprasimo",
                      fontSize: "38px",
                      color: "#111111",
                      lineHeight: 1.05,
                    }}
                  >
                    {ctaText}
                  </span>
                  <span
                    style={{
                      fontFamily: "Figtree",
                      fontSize: "20px",
                      fontWeight: 700,
                      color: "#111111",
                    }}
                  >
                    {urlPath}
                  </span>
                </div>
                <div
                  style={{
                    position: "absolute",
                    right: "22px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <LeafSprigSvg size={44} />
                  <GiftBoxIllustrationSvg size={58} />
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
      { width, height, headers: responseHeaders, fonts: fontList }
    );
  }

  // =========================================================================
  // 3. STORY CARD (1080 x 1920)
  // =========================================================================
  const storyTitleSize = getTitleFontSize(payload.tree.title, 66);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FFF6E5",
          padding: "48px 54px",
          justifyContent: "space-between",
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#12372A",
            border: "3.5px solid #111111",
            borderRadius: "20px",
            boxShadow: "5px 5px 0px #111111",
            padding: "20px 30px",
          }}
        >
          <span
            style={{
              fontFamily: "Figtree",
              fontSize: "28px",
              fontWeight: 700,
              color: "#FFF6E5",
            }}
          >
            {urlPath}
          </span>
          <GroveWordmark fontSize={48} />
        </div>

        {/* Title Banner */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            backgroundColor: "#12372A",
            border: "3.5px solid #111111",
            borderRadius: "24px",
            boxShadow: "6px 6px 0px #111111",
            padding: "36px 28px 34px",
            marginTop: "10px",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: "-20px",
              display: "flex",
              backgroundColor: "#FFE27A",
              border: "3px solid #111111",
              borderRadius: "14px",
              padding: "6px 20px",
              fontFamily: "Figtree",
              fontSize: "20px",
              fontWeight: 700,
              color: "#111111",
            }}
          >
            {purposeLabel}
          </div>

          <div
            style={{
              fontFamily: "Caprasimo",
              fontSize: `${storyTitleSize}px`,
              lineHeight: 1.06,
              color: "#FFF6E5",
              textAlign: "center",
            }}
          >
            {payload.tree.title}
          </div>
          <div
            style={{
              fontFamily: "Figtree",
              fontSize: "24px",
              fontWeight: 700,
              color: "#FFF6E5",
              marginTop: "8px",
            }}
          >
            {urlPath}
          </div>

          <div
            style={{
              position: "absolute",
              bottom: "-22px",
              display: "flex",
              backgroundColor: "#558B58",
              border: "3px solid #111111",
              borderRadius: "999px",
              padding: "7px 26px",
              fontFamily: "Figtree",
              fontSize: "22px",
              fontWeight: 700,
              color: "#FFF6E5",
            }}
          >
            {stageBadge}
          </div>
        </div>

        {/* Hero Tree Photo + Ornaments */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: "14px" }}>
          <TreeVisualBox
            stageDataUri={stageDataUri}
            ornUris={ornUris}
            visibleGifts={visibleGifts}
            placements={placements}
            boxW={972}
            boxH={670}
            ornSize={42}
            topGifter={topGifterHandle}
            badgePosition={topGifterHandle ? "right" : undefined}
          />
        </div>

        {/* Stats Row */}
        <div style={{ display: "flex", gap: "24px", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: "340px",
              backgroundColor: "#FF6B35",
              border: "3.5px solid #111111",
              borderRadius: "22px",
              boxShadow: "5px 5px 0px #111111",
              padding: "24px 20px",
              color: "#111111",
            }}
          >
            <span style={{ fontFamily: "Caprasimo", fontSize: "76px", lineHeight: 1 }}>
              {boxStat}
            </span>
            <span
              style={{
                fontFamily: "Figtree",
                fontSize: "22px",
                fontWeight: 700,
                marginTop: "6px",
              }}
            >
              GIFTS DROPPED
            </span>
            <span style={{ fontFamily: "Figtree", fontSize: "19px", fontWeight: 700 }}>
              boxes
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flex: 1,
              backgroundColor: "#558B58",
              border: "3.5px solid #111111",
              borderRadius: "22px",
              boxShadow: "5px 5px 0px #111111",
              padding: "24px 28px",
              color: "#FFF6E5",
            }}
          >
            <span style={{ fontFamily: "Figtree", fontSize: "34px", fontWeight: 700 }}>
              {progressRatio}
            </span>
            <span style={{ fontFamily: "Figtree", fontSize: "22px", fontWeight: 700 }}>
              {progressSub}
            </span>
            <div
              style={{
                display: "flex",
                width: "100%",
                height: "22px",
                backgroundColor: "#FFF6E5",
                border: "3px solid #111111",
                borderRadius: "999px",
                overflow: "hidden",
                marginTop: "8px",
                marginBottom: "8px",
              }}
            >
              <div
                style={{
                  width: `${progressPct}%`,
                  height: "100%",
                  backgroundColor: "#FF6B35",
                }}
              />
            </div>
            <span style={{ fontFamily: "Figtree", fontSize: "22px", fontWeight: 700 }}>
              {progressRemaining}
            </span>
          </div>
        </div>

        {/* Rope + Clothespin Wish Cards */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            height: "250px",
          }}
        >
          <svg
            width="1080"
            height="48"
            viewBox="0 0 1080 48"
            style={{ position: "absolute", top: "0px", left: "-54px" }}
          >
            <path
              d="M0 10 Q540 52 1080 10"
              stroke="#111111"
              strokeWidth="7"
              fill="none"
            />
            <path
              d="M0 10 Q540 52 1080 10"
              stroke="#C49A6C"
              strokeWidth="3.5"
              fill="none"
            />
          </svg>

          {wishes.length > 0 ? (
            <div
              style={{
                display: "flex",
                gap: "44px",
                marginTop: "22px",
                justifyContent: "center",
              }}
            >
              {wishes.map((w, i) => (
                <div
                  key={i}
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    width: "360px",
                    height: "190px",
                    backgroundColor: i === 0 ? "#FFF6E5" : "#FFE27A",
                    border: "3px solid #111111",
                    borderRadius: "10px",
                    boxShadow: "4px 4px 0px #111111",
                    padding: "28px 22px 18px",
                    transform: i === 0 ? "rotate(-2deg)" : "rotate(2deg)",
                    fontFamily: "Gochi Hand",
                    color: "#111111",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: "-26px",
                      left: "165px",
                      display: "flex",
                    }}
                  >
                    <ClothespinSvg />
                  </div>
                  <div style={{ fontSize: "24px", lineHeight: 1.2 }}>{w.text}</div>
                  <div style={{ fontSize: "22px", textAlign: "right" }}>
                    {`— ${w.author}`}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "520px",
                height: "150px",
                marginTop: "32px",
                backgroundColor: "#FFE27A",
                border: "3px solid #111111",
                borderRadius: "14px",
                boxShadow: "4px 4px 0px #111111",
                padding: "24px 28px",
                transform: "rotate(-1.5deg)",
                fontFamily: "Gochi Hand",
                fontSize: "34px",
                textAlign: "center",
                color: "#111111",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "-26px",
                  left: "248px",
                  display: "flex",
                }}
              >
                <ClothespinSvg />
              </div>
              {fallbackWish}
            </div>
          )}
        </div>

        {/* Bottom CTA Banner */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FF6B35",
            border: "3.5px solid #111111",
            borderRadius: "22px",
            boxShadow: "6px 6px 0px #111111",
            padding: "24px 32px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span
              style={{
                fontFamily: "Caprasimo",
                fontSize: "46px",
                color: "#111111",
                lineHeight: 1.05,
              }}
            >
              {ctaText}
            </span>
            <span
              style={{
                fontFamily: "Figtree",
                fontSize: "24px",
                fontWeight: 700,
                color: "#111111",
                marginTop: "4px",
              }}
            >
              {urlPath}
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              right: "28px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <LeafSprigSvg size={48} />
            <GiftBoxIllustrationSvg size={74} />
          </div>
        </div>
      </div>
    ),
    { width, height, headers: responseHeaders, fonts: fontList }
  );
}
