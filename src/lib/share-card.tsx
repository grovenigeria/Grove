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
  kindLabel: string;
  title: string;
  ownerName: string;
  username: string;
  handleChip: string;
  ownerInitial: string;
  headline: string;
  handwrittenNote: string | null;
  urlPath: string;
  stageNumber: number;
  stageName: string;
  stageChipLabel: string;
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
  raisedOfGoalLabel: string | null;
  ctaText: string;
  statusBanner: string | null;
  showAmounts: boolean;
}

export function buildShareCardModel(payload: PublicTreePayload): ShareCardModel {
  const kind: TreeKind =
    payload.tree.kind === "support" || payload.tree.kind === "fundraiser"
      ? payload.tree.kind
      : "gift";
  const kindLabel =
    kind === "support" ? "Support" : kind === "fundraiser" ? "Fundraiser" : "Gift";
  const ownerName = truncateShareText(payload.ownerDisplayName || payload.tree.title, 26);
  const username = truncateShareText(payload.tree.slug, 24);
  const handleChip = truncateShareText(`${ownerName} · @${payload.tree.slug}`, 34);
  const rawTitle = (payload.tree.title || "").trim();
  const title = truncateShareText(rawTitle, 44);
  const itemName = truncateShareText(
    payload.tree.item_name ||
      (kind === "support"
        ? "Coffee"
        : kind === "fundraiser"
          ? "Contribution"
          : "Gift box"),
    20
  );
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
  const customCta = payload.tree.cta_label?.trim();
  const ctaDefault =
    customCta ||
    (kind === "support"
      ? "Support me"
      : kind === "fundraiser"
        ? "Support this goal"
        : `Drop a ${pluralize(1, itemName).toLowerCase()}`);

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
      ? truncateShareText(`Support ${ownerName}`, 36)
      : kind === "fundraiser"
        ? title || truncateShareText(`Help ${ownerName} reach the goal`, 44)
        : truncateShareText(`Drop a ${pluralize(1, itemName).toLowerCase()} for ${ownerName}`, 44);

  const handwrittenNote =
    kind === "gift"
      ? "it takes a village"
      : kind === "support"
        ? "every little bit counts"
        : null;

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
  const raisedOfGoalLabel =
    showAmounts &&
    kind === "fundraiser" &&
    payload.totalRaisedKobo !== null &&
    payload.tree.goal_amount_kobo
      ? `${formatNaira(payload.totalRaisedKobo)} of ${formatNaira(payload.tree.goal_amount_kobo)}`
      : null;

  return {
    kind,
    kindLabel,
    title,
    ownerName,
    username,
    handleChip,
    ownerInitial,
    headline,
    handwrittenNote,
    urlPath: `grove.ng/${payload.tree.slug}`,
    stageNumber: growth.stage.stageNumber,
    stageName: growth.stage.name,
    stageChipLabel: `Stage ${growth.stage.stageNumber} of 8`,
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
    raisedOfGoalLabel,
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
    const png = await sharp(buf).resize(220, 220, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

async function getQrDataUri(slug: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(`https://www.grove.ng/${slug}`, {
      width: 240,
      margin: 2,
      color: { dark: "#12372A", light: "#FFFFFF" },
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
  notoSans: Buffer;
} | null = null;

const pngDataUriCache = new Map<string, string>();

function getLocalFonts() {
  if (!cachedFonts) {
    const assetsDir = path.join(process.cwd(), "src", "assets");
    cachedFonts = {
      caprasimo: readFileSync(path.join(assetsDir, "Caprasimo-Regular.ttf")),
      figtree: readFileSync(path.join(assetsDir, "Figtree-Bold.woff")),
      gochi: readFileSync(path.join(assetsDir, "GochiHand-Regular.ttf")),
      notoSans: readFileSync(path.join(assetsDir, "NotoSans-Bold.ttf")),
    };
  }
  return cachedFonts;
}

async function getCoverStageDataUri(
  stageNumber: number,
  width: number,
  height: number
): Promise<string> {
  const relPath = `tree/stage-${stageNumber}.webp`;
  const key = `${relPath}:cover:${width}x${height}`;
  const existing = pngDataUriCache.get(key);
  if (existing) return existing;
  const fullPath = path.join(process.cwd(), "public", relPath);
  const pngBuf = await sharp(fullPath)
    .resize(width, height, { fit: "cover", position: "bottom" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const uri = `data:image/png;base64,${pngBuf.toString("base64")}`;
  pngDataUriCache.set(key, uri);
  return uri;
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

  const FOREST = "#12372A";
  const CREAM = "#FFF5E1";
  const TANGERINE = "#FF6B35";
  const SAGE = "#7BD389";
  const GOLD = "#FFE27A";
  const CARD_BORDER = `3px solid ${FOREST}`;
  const CARD_SHADOW = `6px 6px 0px ${FOREST}`;
  const SMALL_SHADOW = `4px 4px 0px ${FOREST}`;

  const treeDims =
    format === "story"
      ? { w: 880, h: model.kind === "fundraiser" ? 500 : model.kind === "support" ? 500 : 580 }
      : format === "square"
        ? { w: 944, h: model.kind === "fundraiser" ? 320 : 450 }
        : { w: 460, h: 430 };

  const [stageDataUri, avatarUri, qrUri] = await Promise.all([
    getCoverStageDataUri(model.stageNumber, treeDims.w, treeDims.h),
    getAvatarDataUri(payload.tree.avatar_url),
    getQrDataUri(payload.tree.slug),
  ]);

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
    { name: "NotoSans", data: fonts.notoSans, style: "normal" as const, weight: 700 as const },
  ];

  const renderGroveLogo = (fontSize: number, centered = false) => {
    const ornSize = Math.round(fontSize * 0.74);
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: centered ? "center" : "flex-start",
          gap: "2px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontFamily: "Caprasimo",
            fontSize: `${fontSize}px`,
            lineHeight: 1,
            color: FOREST,
            letterSpacing: "-0.02em",
          }}
        >
          <span>Gr</span>
          <svg
            width={ornSize}
            height={Math.round(ornSize * 1.15)}
            viewBox="0 0 36 42"
            style={{ marginLeft: "1px", marginRight: "1px", marginTop: "-4px" }}
          >
            <path
              d="M18 11 C19 5, 25 3, 27 6 C25 10, 21 11, 18 11 Z"
              fill={SAGE}
              stroke={FOREST}
              strokeWidth="2.2"
            />
            <path
              d="M18 3 C17.5 6, 18 9, 18 12"
              stroke={FOREST}
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />
            <circle
              cx="18"
              cy="25"
              r="12.5"
              fill={TANGERINE}
              stroke={FOREST}
              strokeWidth="2.6"
            />
            <path
              d="M12.5 20 C13.5 17, 16 16, 18 16.5"
              stroke={CREAM}
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <span>ve</span>
        </div>
        <span
          style={{
            fontFamily: "Figtree, NotoSans",
            fontSize: `${Math.max(15, Math.round(fontSize * 0.36))}px`,
            fontWeight: 700,
            color: FOREST,
          }}
        >
          collect on grove
        </span>
      </div>
    );
  };

  const renderAvatarCircle = (size: number, borderW = 3) =>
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
          border: `${borderW}px solid ${FOREST}`,
          objectFit: "cover",
          backgroundColor: "#FFFFFF",
        }}
      />
    ) : (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "999px",
          border: `${borderW}px solid ${FOREST}`,
          backgroundColor: TANGERINE,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Caprasimo",
          fontSize: `${Math.round(size * 0.48)}px`,
          color: "#FFFFFF",
        }}
      >
        {model.ownerInitial}
      </div>
    );

  const renderHandleChip = (avatarSize = 34, fontSize = 20) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        backgroundColor: "#FFFFFF",
        border: CARD_BORDER,
        borderRadius: "999px",
        padding: "6px 18px 6px 8px",
      }}
    >
      {renderAvatarCircle(avatarSize, 2)}
      <span
        style={{
          fontFamily: "NotoSans, Figtree",
          fontSize: `${fontSize}px`,
          fontWeight: 700,
          color: FOREST,
        }}
      >
        {model.handleChip}
      </span>
    </div>
  );

  const renderKindChip = (fontSize = 18) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        backgroundColor: SAGE,
        border: CARD_BORDER,
        borderRadius: "999px",
        padding: "5px 16px",
        fontFamily: "Figtree, NotoSans",
        fontSize: `${fontSize}px`,
        fontWeight: 700,
        color: FOREST,
      }}
    >
      {model.kindLabel}
    </div>
  );

  const renderTreeFrame = (w: number, h: number) => (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: `${w}px`,
        height: `${h}px`,
        backgroundColor: CREAM,
        border: CARD_BORDER,
        borderRadius: "24px",
        boxShadow: CARD_SHADOW,
        overflow: "hidden",
      }}
    >
      <img
        src={stageDataUri}
        alt=""
        width={w}
        height={h}
        style={{
          width: `${w}px`,
          height: `${h}px`,
          objectFit: "cover",
          objectPosition: "bottom center",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: "14px",
          left: "14px",
          display: "flex",
          backgroundColor: "#FFFFFF",
          border: CARD_BORDER,
          borderRadius: "999px",
          padding: "5px 14px",
          fontFamily: "Figtree, NotoSans",
          fontSize: format === "story" ? "18px" : "15px",
          fontWeight: 700,
          color: FOREST,
        }}
      >
        {model.stageChipLabel}
      </div>
    </div>
  );

  const renderFundraiserProgressCard = (compact = false) => {
    if (model.kind !== "fundraiser") return null;
    const statusChip = model.goalReached
      ? "Goal reached"
      : model.deadlineLabel;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: compact ? "8px" : "12px",
          backgroundColor: "#FFFFFF",
          border: CARD_BORDER,
          borderRadius: "24px",
          boxShadow: CARD_SHADOW,
          padding: compact ? "14px 18px" : "20px 24px",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "NotoSans, Figtree",
            fontSize: compact ? "18px" : "24px",
            fontWeight: 700,
            color: FOREST,
          }}
        >
          <span>{`${model.goalPercent}% of goal`}</span>
          {statusChip ? (
            <span
              style={{
                backgroundColor: model.isEnded || model.goalReached ? GOLD : FOREST,
                color: model.isEnded || model.goalReached ? FOREST : "#FFFFFF",
                border: `2px solid ${FOREST}`,
                borderRadius: "999px",
                padding: "4px 14px",
                fontSize: compact ? "14px" : "18px",
              }}
            >
              {statusChip}
            </span>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            width: "100%",
            height: compact ? "16px" : "22px",
            borderRadius: "999px",
            border: CARD_BORDER,
            backgroundColor: CREAM,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${Math.max(4, model.goalPercent)}%`,
              height: "100%",
              backgroundColor: SAGE,
            }}
          />
        </div>
        {model.raisedOfGoalLabel ? (
          <div
            style={{
              display: "flex",
              fontFamily: "NotoSans, Figtree",
              fontSize: compact ? "16px" : "20px",
              fontWeight: 700,
              color: FOREST,
            }}
          >
            {model.raisedOfGoalLabel}
          </div>
        ) : null}
      </div>
    );
  };

  const renderOrangeButton = (fontSize = 30, py = 16) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "12px",
        width: "100%",
        backgroundColor: model.statusBanner ? GOLD : TANGERINE,
        border: CARD_BORDER,
        borderRadius: "24px",
        boxShadow: CARD_SHADOW,
        padding: `${py}px 24px`,
      }}
    >
      <span
        style={{
          fontFamily: "Caprasimo, NotoSans",
          fontSize: `${fontSize}px`,
          color: FOREST,
          lineHeight: 1.05,
        }}
      >
        {model.ctaText}
      </span>
      {model.kind === "support" && model.unitPriceLabel ? (
        <span
          style={{
            backgroundColor: CREAM,
            border: `2.5px solid ${FOREST}`,
            borderRadius: "999px",
            padding: "4px 12px",
            fontFamily: "NotoSans, Figtree",
            fontSize: `${Math.max(16, Math.round(fontSize * 0.62))}px`,
            fontWeight: 700,
            color: FOREST,
          }}
        >
          {model.unitPriceLabel}
        </span>
      ) : null}
    </div>
  );

  const renderLinkBar = (opts: { qrSize: number; fontSize: number; py?: number }) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        backgroundColor: "#FFFFFF",
        border: CARD_BORDER,
        borderRadius: "24px",
        boxShadow: CARD_SHADOW,
        padding: `${opts.py ?? 14}px 22px`,
      }}
    >
      <span
        style={{
          fontFamily: "NotoSans, Figtree",
          fontSize: `${opts.fontSize}px`,
          fontWeight: 700,
          color: FOREST,
        }}
      >
        {model.urlPath}
      </span>
      {qrUri && opts.qrSize > 0 ? (
        <div
          style={{
            display: "flex",
            padding: "6px",
            backgroundColor: "#FFFFFF",
            border: `2.5px solid ${FOREST}`,
            borderRadius: "14px",
          }}
        >
          <img
            src={qrUri}
            alt=""
            width={opts.qrSize}
            height={opts.qrSize}
            style={{ width: `${opts.qrSize}px`, height: `${opts.qrSize}px` }}
          />
        </div>
      ) : null}
    </div>
  );

  // =========================================================================
  // 1. STORY CARD (1080 x 1920) — Option 1A / 2A / 3A
  // =========================================================================
  if (format === "story") {
    const headlineSize = getTitleFontSize(model.headline, 86);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: CREAM,
            paddingTop: "250px",
            paddingBottom: "300px",
            paddingLeft: "48px",
            paddingRight: "48px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              width: "984px",
              height: "100%",
              backgroundColor: CREAM,
              border: CARD_BORDER,
              borderRadius: "28px",
              boxShadow: CARD_SHADOW,
              padding: "36px 48px",
            }}
          >
            {/* Logo + tagline */}
            {renderGroveLogo(52, true)}

            {/* Kind-specific upper block */}
            {model.kind === "gift" ? renderHandleChip(38, 24) : null}

            {model.kind === "support" ? (
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  paddingBottom: "18px",
                }}
              >
                {renderAvatarCircle(196, 4)}
                <div
                  style={{
                    position: "absolute",
                    bottom: "0px",
                    display: "flex",
                    backgroundColor: "#FFFFFF",
                    border: CARD_BORDER,
                    borderRadius: "999px",
                    boxShadow: SMALL_SHADOW,
                    padding: "5px 20px",
                    fontFamily: "NotoSans, Figtree",
                    fontSize: "24px",
                    fontWeight: 700,
                    color: FOREST,
                  }}
                >
                  {model.ownerName}
                </div>
              </div>
            ) : null}

            {/* Headline */}
            <div
              style={{
                display: "flex",
                textAlign: "center",
                justifyContent: "center",
                fontFamily: "Caprasimo",
                fontSize: `${headlineSize}px`,
                lineHeight: 1.05,
                color: FOREST,
                maxHeight: "196px",
                overflow: "hidden",
              }}
            >
              {model.headline}
            </div>

            {/* Fundraiser progress card */}
            {model.kind === "fundraiser" ? renderFundraiserProgressCard(false) : null}

            {/* Tree Frame */}
            {renderTreeFrame(treeDims.w, treeDims.h)}

            {/* Orange CTA button + optional handwritten note */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
                width: "100%",
              }}
            >
              {renderOrangeButton(36, 18)}
              {model.handwrittenNote ? (
                <span
                  style={{
                    fontFamily: "Gochi Hand",
                    fontSize: "30px",
                    color: FOREST,
                  }}
                >
                  {model.handwrittenNote}
                </span>
              ) : null}
            </div>

            {/* Link bar with QR >= 180px */}
            {renderLinkBar({ qrSize: 184, fontSize: 40, py: 12 })}
          </div>
        </div>
      ),
      { width, height, headers: responseHeaders, fonts: fontList }
    );
  }

  // =========================================================================
  // 2. SQUARE POST (1080 x 1080)
  // =========================================================================
  if (format === "square") {
    const headlineSize = getTitleFontSize(model.headline, 58);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundColor: CREAM,
            padding: "28px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "100%",
              height: "100%",
              backgroundColor: CREAM,
              border: CARD_BORDER,
              borderRadius: "28px",
              boxShadow: CARD_SHADOW,
              padding: "26px 36px",
            }}
          >
            {/* Header row + divider */}
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  {renderGroveLogo(38, false)}
                  {renderKindChip(18)}
                </div>
                {renderHandleChip(34, 18)}
              </div>
              <div style={{ width: "100%", height: "3px", backgroundColor: FOREST }} />
            </div>

            {/* Headline */}
            <div
              style={{
                display: "flex",
                fontFamily: "Caprasimo",
                fontSize: `${headlineSize}px`,
                lineHeight: 1.05,
                color: FOREST,
                maxHeight: "126px",
                overflow: "hidden",
              }}
            >
              {model.headline}
            </div>

            {/* Fundraiser progress card (omitted for gift & support) */}
            {model.kind === "fundraiser" ? renderFundraiserProgressCard(true) : null}

            {/* Tree Frame */}
            <div style={{ display: "flex", justifyContent: "center" }}>
              {renderTreeFrame(treeDims.w, treeDims.h)}
            </div>

            {/* Button + handwritten note on left, QR on right */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "20px",
                width: "100%",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: "8px",
                  flex: 1,
                }}
              >
                {renderOrangeButton(28, 14)}
                {model.handwrittenNote ? (
                  <span
                    style={{
                      fontFamily: "Gochi Hand",
                      fontSize: "24px",
                      color: FOREST,
                      paddingLeft: "8px",
                    }}
                  >
                    {model.handwrittenNote}
                  </span>
                ) : null}
              </div>
              {qrUri ? (
                <div
                  style={{
                    display: "flex",
                    padding: "8px",
                    backgroundColor: "#FFFFFF",
                    border: CARD_BORDER,
                    borderRadius: "20px",
                    boxShadow: SMALL_SHADOW,
                  }}
                >
                  <img
                    src={qrUri}
                    alt=""
                    width={116}
                    height={116}
                    style={{ width: "116px", height: "116px" }}
                  />
                </div>
              ) : null}
            </div>

            {/* Link bar below */}
            {renderLinkBar({ qrSize: 0, fontSize: 28, py: 12 })}
          </div>
        </div>
      ),
      { width, height, headers: responseHeaders, fonts: fontList }
    );
  }

  // =========================================================================
  // 3. LINK PREVIEW / OG (1200 x 630)
  // =========================================================================
  const ogHeadlineSize = getTitleFontSize(model.headline, 44);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: CREAM,
          padding: "22px",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            backgroundColor: CREAM,
            border: CARD_BORDER,
            borderRadius: "26px",
            boxShadow: CARD_SHADOW,
            padding: "24px 28px",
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
              flex: 1,
              height: "100%",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              {renderGroveLogo(34, false)}
              {renderKindChip(16)}
            </div>

            <div
              style={{
                display: "flex",
                fontFamily: "Caprasimo",
                fontSize: `${ogHeadlineSize}px`,
                lineHeight: 1.06,
                color: FOREST,
                maxHeight: "144px",
                overflow: "hidden",
              }}
            >
              {model.headline}
            </div>

            {model.kind === "fundraiser" ? renderFundraiserProgressCard(true) : null}

            {renderOrangeButton(26, 12)}

            {renderLinkBar({ qrSize: 64, fontSize: 24, py: 10 })}
          </div>

          {/* Right Column */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              justifyContent: "space-between",
              width: "460px",
              height: "100%",
            }}
          >
            {renderHandleChip(30, 16)}
            {renderTreeFrame(treeDims.w, treeDims.h)}
          </div>
        </div>
      </div>
    ),
    { width, height, headers: responseHeaders, fonts: fontList }
  );
}
