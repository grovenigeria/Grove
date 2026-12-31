/* eslint-disable @next/next/no-img-element */
import { readFileSync } from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import QRCode from "qrcode";
import {
  getFundraiserDeadlineStatus,
  resolveTreeGrowth,
} from "@/lib/growth";
import { computeDeterministicOrnamentPlacements } from "@/lib/tree-placement";
import type { PublicGift, PublicTreePayload, TreeKind, TreePurpose } from "@/lib/types";
import { formatTreeCountLabel, pluralize, resolveTreeCta } from "@/lib/tree-config";
import { formatNaira } from "@/lib/security";

export function truncateShareText(raw: string, maxLen: number): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  if (maxLen <= 1) return clean.slice(0, maxLen);
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export interface ShareCardModel {
  kind: TreeKind;
  title: string;
  ownerName: string;
  ownerInitial: string;
  headline: string;
  urlPath: string;
  stageNumber: number;
  stageName: string;
  countLabel: string;
  itemName: string;
  unitPriceLabel: string | null;
  isFundraiserGoalMode: boolean;
  goalPercent: number;
  goalReached: boolean;
  deadlineLabel: string | null;
  isEnded: boolean;
  raisedLabel: string | null;
  goalLabel: string | null;
  ctaText: string;
  statusBanner: string | null;
  showAmounts: boolean;
}

export function buildShareCardModel(payload: PublicTreePayload): ShareCardModel {
  const kind: TreeKind =
    payload.tree.kind === "support" || payload.tree.kind === "fundraiser"
      ? payload.tree.kind
      : "gift";
  const ownerName = truncateShareText(payload.ownerDisplayName || payload.tree.title, 28);
  const title = truncateShareText(payload.tree.title, 44);
  const itemName = truncateShareText(payload.tree.item_name || "Gift box", 20);
  const ownerInitial = (ownerName || title || "G").charAt(0).toUpperCase();
  const showAmounts = Boolean(payload.tree.is_amounts_public);

  const growth = resolveTreeGrowth({
    kind,
    totalBoxes: payload.totalBoxes,
    totalRaisedKobo: payload.totalRaisedKobo,
    goalAmountKobo: payload.tree.goal_amount_kobo,
  });

  const deadlineStatus =
    kind === "fundraiser"
      ? getFundraiserDeadlineStatus(payload.tree.deadline_at)
      : { hasDeadline: false, isEnded: false, daysLeft: 0, label: null };

  const isEnded = !payload.tree.is_active || Boolean(payload.tree.deleted_at) || deadlineStatus.isEnded;
  const ctaDefault = resolveTreeCta(kind, payload.tree.cta_label);
  const statusBanner =
    kind === "fundraiser"
      ? deadlineStatus.isEnded
        ? "Ended"
        : growth.goalReached
          ? "Goal reached"
          : null
      : isEnded
        ? "Ended"
        : null;

  const headline =
    kind === "support"
      ? truncateShareText(`Support ${ownerName}`, 40)
      : kind === "fundraiser"
        ? title
        : truncateShareText(`Drop a ${pluralize(1, itemName).toLowerCase()} for ${ownerName}`, 46);

  const unitPriceLabel =
    showAmounts && payload.tree.box_price_kobo > 0
      ? formatNaira(payload.tree.box_price_kobo)
      : null;

  const raisedLabel =
    showAmounts && kind === "fundraiser" && payload.totalRaisedKobo !== null
      ? `${formatNaira(payload.totalRaisedKobo)} raised`
      : null;
  const goalLabel =
    showAmounts && kind === "fundraiser" && payload.tree.goal_amount_kobo
      ? `Goal ${formatNaira(payload.tree.goal_amount_kobo)}`
      : null;

  return {
    kind,
    title,
    ownerName,
    ownerInitial,
    headline,
    urlPath: `grove.ng/${payload.tree.slug}`,
    stageNumber: growth.stage.stageNumber,
    stageName: growth.stage.name,
    countLabel: formatTreeCountLabel({
      count: payload.totalBoxes,
      kind,
      itemName,
    }),
    itemName,
    unitPriceLabel,
    isFundraiserGoalMode: growth.isFundraiserGoalMode,
    goalPercent: growth.goalPercent,
    goalReached: growth.goalReached,
    deadlineLabel: deadlineStatus.label,
    isEnded,
    raisedLabel,
    goalLabel,
    ctaText: statusBanner ?? ctaDefault,
    statusBanner,
    showAmounts,
  };
}

async function getAvatarDataUri(avatarUrl: string | null | undefined): Promise<string | null> {
  if (!avatarUrl || !/^https?:\/\//i.test(avatarUrl)) return null;
  try {
    const res = await fetch(avatarUrl, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const png = await sharp(buf).resize(160, 160, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

async function getQrDataUri(slug: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(`https://www.grove.ng/${slug}`, {
      width: 180,
      margin: 1,
      color: { dark: "#12372A", light: "#FFF6E5" },
    });
  } catch {
    return null;
  }
}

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
  const { payload, format } = params;
  const { width, height } = SHARE_CARD_FORMATS[format];
  const fonts = getLocalFonts();
  const model = buildShareCardModel(payload);

  const stageDataUri = await getPngDataUri(`tree/stage-${model.stageNumber}.webp`, 900);
  const ornUris = await Promise.all(
    [1, 2, 3, 4, 5].map((n) => getPngDataUri(`tree/ornaments/orn-${n}.webp`, 88))
  );
  const [avatarUri, qrUri] = await Promise.all([
    getAvatarDataUri(payload.tree.avatar_url),
    format === "story" || format === "square"
      ? getQrDataUri(payload.tree.slug)
      : Promise.resolve(null),
  ]);

  const visibleGifts = payload.gifts.slice(0, 60);
  const placements = computeDeterministicOrnamentPlacements(
    visibleGifts.map((g, i) => g.slot_index ?? i),
    model.stageNumber
  );

  const ornamentBucket = Math.floor(payload.totalBoxes / 5);
  const cacheTag = `"${payload.tree.id}-k${model.kind}-s${model.stageNumber}-b${ornamentBucket}-p${model.goalPercent}-a${
    model.showAmounts ? 1 : 0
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

  const renderAvatar = (size: number) =>
    avatarUri ? (
      <img
        src={avatarUri}
        alt=""
        width={size}
        height={size}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "999px",
          border: "3px solid #111111",
          objectFit: "cover",
        }}
      />
    ) : (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "999px",
          border: "3px solid #111111",
          backgroundColor: "#FFE27A",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Caprasimo",
          fontSize: `${Math.round(size * 0.48)}px`,
          color: "#12372A",
        }}
      >
        {model.ownerInitial}
      </div>
    );

  const renderTreeCanvas = (boxW: number, boxH: number, showOrnaments: boolean) => (
    <div
      style={{
        position: "relative",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        width: `${boxW}px`,
        height: `${boxH}px`,
        backgroundColor: "#FFF6E5",
        border: "3px solid #111111",
        borderRadius: "20px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          display: "flex",
          backgroundColor: "#12372A",
          color: "#FFF6E5",
          borderRadius: "999px",
          padding: "5px 12px",
          fontFamily: "Figtree",
          fontSize: "13px",
          fontWeight: 700,
        }}
      >
        {`STAGE ${model.stageNumber}: ${model.stageName.toUpperCase()}`}
      </div>
      <img
        src={stageDataUri}
        alt=""
        width={boxW}
        height={boxH}
        style={{
          width: `${boxW}px`,
          height: `${boxH}px`,
          objectFit: "contain",
          objectPosition: "bottom center",
        }}
      />
      {showOrnaments &&
        visibleGifts.map((gift, idx) => {
          const pos = placements.get(gift.slot_index ?? idx);
          if (!pos) return null;
          const leftPx = Math.round((pos.xPct / 100) * boxW) - 14;
          const topPx = Math.round((pos.yPct / 100) * boxH) - 14;
          const ornSrc = ornUris[idx % ornUris.length];
          return (
            <img
              key={gift.id ?? idx}
              src={ornSrc}
              alt=""
              width={28}
              height={28}
              style={{
                position: "absolute",
                left: `${leftPx}px`,
                top: `${topPx}px`,
                width: "28px",
                height: "28px",
              }}
            />
          );
        })}
    </div>
  );

  const renderProgressBlock = (barHeight = 20) => {
    if (model.kind !== "fundraiser") return null;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          backgroundColor: "#FFFFFF",
          border: "3px solid #111111",
          borderRadius: "16px",
          padding: "14px 16px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "Figtree",
            fontSize: "18px",
            fontWeight: 700,
            color: "#12372A",
          }}
        >
          <span>{model.goalReached ? "Goal reached" : `${model.goalPercent}% of goal`}</span>
          {model.deadlineLabel ? (
            <span
              style={{
                backgroundColor: model.isEnded ? "#FFE27A" : "#FFF6E5",
                border: "2px solid #111111",
                borderRadius: "999px",
                padding: "2px 10px",
                fontSize: "14px",
                color: "#111111",
              }}
            >
              {model.deadlineLabel}
            </span>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            width: "100%",
            height: `${barHeight}px`,
            borderRadius: "999px",
            border: "2px solid #111111",
            backgroundColor: "#FFF6E5",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${Math.max(4, model.goalPercent)}%`,
              height: "100%",
              backgroundColor: "#7BD389",
            }}
          />
        </div>
        {model.raisedLabel && model.goalLabel ? (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontFamily: "Figtree",
              fontSize: "15px",
              fontWeight: 700,
              color: "#111111",
            }}
          >
            <span>{model.raisedLabel}</span>
            <span>{model.goalLabel}</span>
          </div>
        ) : null}
      </div>
    );
  };

  const renderSupportCtaGraphic = () => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#FF6B35",
        border: "3px solid #111111",
        borderRadius: "16px",
        boxShadow: "4px 4px 0px #111111",
        padding: "14px 18px",
        fontFamily: "Figtree",
        fontSize: "20px",
        fontWeight: 700,
        color: "#111111",
      }}
    >
      <span>{`Send ${model.itemName}`}</span>
      {model.unitPriceLabel ? <span>{model.unitPriceLabel}</span> : null}
    </div>
  );

  // =========================================================================
  // 1. OG LINK PREVIEW (1200 x 630)
  // =========================================================================
  if (format === "og") {
    const headlineSize = getTitleFontSize(model.headline, 44);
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
              padding: "28px 34px",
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
                width: "560px",
                height: "100%",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      backgroundColor: "#12372A",
                      borderRadius: "16px",
                      border: "3px solid #111111",
                      padding: "8px 16px",
                    }}
                  >
                    <GroveWordmark fontSize={30} />
                    <span
                      style={{
                        fontFamily: "Figtree",
                        fontSize: "16px",
                        fontWeight: 700,
                        color: "#FFE27A",
                      }}
                    >
                      {model.urlPath}
                    </span>
                  </div>
                  {renderAvatar(64)}
                </div>

                <div
                  style={{
                    display: "flex",
                    fontFamily: "Caprasimo",
                    fontSize: `${headlineSize}px`,
                    lineHeight: 1.06,
                    color: "#111111",
                  }}
                >
                  {model.headline}
                </div>

                <div
                  style={{
                    display: "flex",
                    fontFamily: "Figtree",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#12372A",
                  }}
                >
                  {`${model.title} · ${model.countLabel}`}
                </div>
              </div>

              {model.kind === "fundraiser"
                ? renderProgressBlock(18)
                : model.kind === "support"
                  ? renderSupportCtaGraphic()
                  : null}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: model.statusBanner ? "#FFE27A" : "#FF6B35",
                  border: "3px solid #111111",
                  borderRadius: "16px",
                  boxShadow: "4px 4px 0px #111111",
                  padding: "12px 20px",
                }}
              >
                <span
                  style={{
                    fontFamily: "Caprasimo",
                    fontSize: "24px",
                    color: "#111111",
                  }}
                >
                  {model.ctaText.toUpperCase()}
                </span>
                <span
                  style={{
                    fontFamily: "Figtree",
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#111111",
                  }}
                >
                  {model.urlPath}
                </span>
              </div>
            </div>

            {/* Right Column: Tree Hero */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flex: 1,
              }}
            >
              {renderTreeCanvas(
                model.kind === "support" ? 440 : 510,
                model.kind === "support" ? 420 : 510,
                model.kind === "gift"
              )}
            </div>
          </div>
        </div>
      ),
      { width, height, headers: responseHeaders, fonts: fontList }
    );
  }

  // =========================================================================
  // 2. SQUARE POST (1080 x 1080) & 3. STORY CARD (1080 x 1920)
  // =========================================================================
  const isStory = format === "story";
  const headlineSize = getTitleFontSize(model.headline, isStory ? 62 : 48);
  const treeBoxW = isStory ? 900 : model.kind === "support" ? 560 : 760;
  const treeBoxH = isStory ? (model.kind === "support" ? 680 : 860) : model.kind === "support" ? 410 : 500;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FFF6E5",
          padding: isStory ? "44px 48px" : "36px 40px",
          gap: isStory ? "24px" : "18px",
        }}
      >
        {/* Top Row: Grove Pill + URL + Avatar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              backgroundColor: "#12372A",
              borderRadius: "18px",
              border: "3px solid #111111",
              padding: "10px 20px",
            }}
          >
            <GroveWordmark fontSize={isStory ? 38 : 32} />
            <span
              style={{
                fontFamily: "Figtree",
                fontSize: isStory ? "22px" : "18px",
                fontWeight: 700,
                color: "#FFE27A",
              }}
            >
              {model.urlPath}
            </span>
          </div>
          {renderAvatar(isStory ? 110 : 84)}
        </div>

        {/* Support Profile-First Top Block OR Standard Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              fontFamily: "Caprasimo",
              fontSize: `${headlineSize}px`,
              lineHeight: 1.06,
              color: "#111111",
            }}
          >
            {model.headline}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Figtree",
              fontSize: isStory ? "26px" : "20px",
              fontWeight: 700,
              color: "#12372A",
            }}
          >
            {`${truncateShareText(model.title, 36)} · ${model.countLabel}`}
          </div>
        </div>

        {model.kind === "support" ? renderSupportCtaGraphic() : null}
        {model.kind === "fundraiser" ? renderProgressBlock(isStory ? 24 : 20) : null}

        {/* Tree Hero */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          {renderTreeCanvas(treeBoxW, treeBoxH, model.kind === "gift")}
        </div>

        {/* Bottom CTA + QR */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "20px",
            backgroundColor: model.statusBanner ? "#FFE27A" : "#FF6B35",
            border: "3.5px solid #111111",
            borderRadius: "22px",
            boxShadow: "6px 6px 0px #111111",
            padding: isStory ? "22px 28px" : "16px 24px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px", flex: 1 }}>
            <span
              style={{
                fontFamily: "Caprasimo",
                fontSize: isStory ? "42px" : "32px",
                color: "#111111",
                lineHeight: 1.05,
              }}
            >
              {model.ctaText.toUpperCase()}
            </span>
            <span
              style={{
                fontFamily: "Figtree",
                fontSize: isStory ? "22px" : "18px",
                fontWeight: 700,
                color: "#111111",
              }}
            >
              {model.urlPath}
            </span>
          </div>
          {qrUri ? (
            <div
              style={{
                display: "flex",
                padding: "6px",
                backgroundColor: "#FFF6E5",
                border: "2.5px solid #111111",
                borderRadius: "14px",
              }}
            >
              <img
                src={qrUri}
                alt=""
                width={isStory ? 112 : 88}
                height={isStory ? 112 : 88}
                style={{
                  width: `${isStory ? 112 : 88}px`,
                  height: `${isStory ? 112 : 88}px`,
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    ),
    { width, height, headers: responseHeaders, fonts: fontList }
  );
}
