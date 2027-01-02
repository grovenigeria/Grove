import { readFileSync } from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import QRCode from "qrcode";
import {
  getFundraiserDeadlineStatus,
  resolveTreeGrowth,
} from "@/lib/growth";
import type {
  PublicTreePayload,
  ShareCardAccent,
  ShareCardTemplate,
  TreeKind,
} from "@/lib/types";
import { formatTreeCountLabel, pluralize } from "@/lib/tree-config";
import { formatNaira } from "@/lib/security";
import {
  GroveLogoWordmark,
  SHARE_CARD_ACCENTS,
  SHARE_CARD_FORMATS,
  SHARE_CARD_TEMPLATES,
  getShareCardLayoutMetrics,
  type ShareCardFormat,
  type ShareCardModel,
  type ShareCardTemplateRenderer,
} from "@/lib/share-card-types";
import { renderBlocksTemplate } from "@/lib/share-card-templates/blocks";
import { renderPhotoTemplate } from "@/lib/share-card-templates/photo";

export {
  SHARE_CARD_ACCENTS,
  SHARE_CARD_FORMATS,
  SHARE_CARD_TEMPLATES,
  getShareCardLayoutMetrics,
  type ShareCardFormat,
  type ShareCardModel,
};

const TEMPLATE_REGISTRY: Record<ShareCardTemplate, ShareCardTemplateRenderer> = {
  blocks: renderBlocksTemplate,
  photo: renderPhotoTemplate,
};

const KIND_DEFAULT_CTAS: Record<TreeKind, string> = {
  gift: "Drop a gift box",
  support: "Support me",
  fundraiser: "Support this goal",
};

const ALL_DEFAULT_CTA_LABELS = new Set([
  "drop a gift box",
  "support me",
  "support this goal",
  "contribute",
]);

export function truncateShareText(raw: string, maxLen: number): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  if (maxLen <= 1) return clean.slice(0, maxLen);
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function resolveCardOwnerName(payload: PublicTreePayload): string {
  const raw = (payload.ownerDisplayName || "").trim();
  if (raw && raw.toLowerCase() !== "grove host") {
    return truncateShareText(raw, 22);
  }
  const slug = (payload.tree.slug || "grove").trim();
  const cap = slug.charAt(0).toUpperCase() + slug.slice(1);
  return truncateShareText(cap, 22);
}

export function buildShareCardModel(
  payload: PublicTreePayload,
  overrides?: { caption?: string | null }
): ShareCardModel {
  const kind: TreeKind =
    payload.tree.kind === "support" || payload.tree.kind === "fundraiser"
      ? payload.tree.kind
      : "gift";
  const kindLabel =
    kind === "support" ? "Support" : kind === "fundraiser" ? "Fundraiser" : "Gift";
  const kindUpperLabel =
    kind === "support"
      ? "CREATOR SUPPORT"
      : kind === "fundraiser"
        ? "FUNDRAISER"
        : "GIFTS & SURPRISES";

  const ownerName = resolveCardOwnerName(payload);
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

  const isEnded =
    !payload.tree.is_active ||
    Boolean(payload.tree.deleted_at) ||
    deadlineStatus.isEnded;

  const customCta = payload.tree.cta_label?.trim() || "";
  const isOtherKindDefault =
    customCta.length > 0 &&
    ALL_DEFAULT_CTA_LABELS.has(customCta.toLowerCase()) &&
    customCta.toLowerCase() !== KIND_DEFAULT_CTAS[kind].toLowerCase();

  const ctaDefault =
    customCta && !isOtherKindDefault ? customCta : KIND_DEFAULT_CTAS[kind];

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
        ? truncateShareText(`Help ${ownerName} reach the goal`, 42)
        : truncateShareText(`Drop a gift box for ${ownerName}`, 42);

  const rawCaption =
    overrides?.caption !== undefined ? overrides.caption : payload.tree.card_caption;
  const caption =
    rawCaption && rawCaption.trim().length > 0
      ? truncateShareText(rawCaption, 60)
      : null;

  const subCopy =
    kind === "support"
      ? "Send financial backing, tips, or love through one link."
      : kind === "fundraiser"
        ? ""
        : `Drop a ${pluralize(1, itemName).toLowerCase()} on Grove to support ${ownerName} directly.`;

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
      ? `${formatNaira(payload.totalRaisedKobo)} raised of ${formatNaira(payload.tree.goal_amount_kobo)}`
      : null;

  return {
    kind,
    kindLabel,
    kindUpperLabel,
    title,
    ownerName,
    username,
    handleChip,
    ownerInitial,
    headline,
    caption,
    subCopy,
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

let cachedFonts: {
  frauncesSemiBold: Buffer;
  frauncesExtraBold: Buffer;
  figtreeRegular: Buffer;
  figtreeBold: Buffer;
  notoSans: Buffer;
} | null = null;

const pngDataUriCache = new Map<string, string>();

function getLocalFonts() {
  if (!cachedFonts) {
    const assetsDir = path.join(process.cwd(), "src", "assets");
    cachedFonts = {
      frauncesSemiBold: readFileSync(path.join(assetsDir, "Fraunces-SemiBold.ttf")),
      frauncesExtraBold: readFileSync(path.join(assetsDir, "Fraunces-ExtraBold.ttf")),
      figtreeRegular: readFileSync(path.join(assetsDir, "Figtree-Regular.ttf")),
      figtreeBold: readFileSync(path.join(assetsDir, "Figtree-Bold.ttf")),
      notoSans: readFileSync(path.join(assetsDir, "NotoSans-Bold.ttf")),
    };
  }
  return cachedFonts;
}

async function getCardPhotoDataUri(
  coverImageUrl: string | null | undefined,
  stageNumber: number,
  width: number,
  height: number
): Promise<string> {
  if (coverImageUrl && /^https?:\/\//i.test(coverImageUrl)) {
    try {
      const res = await fetch(coverImageUrl, { signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const pngBuf = await sharp(buf)
          .resize(width, height, { fit: "cover", position: "bottom" })
          .png({ compressionLevel: 9 })
          .toBuffer();
        return `data:image/png;base64,${pngBuf.toString("base64")}`;
      }
    } catch {
      // fall through to stage image
    }
  }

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

async function getAvatarDataUri(
  avatarUrl: string | null | undefined
): Promise<string | null> {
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

async function getQrDataUri(
  slug: string,
  lightHex = "#FFF5E1"
): Promise<string | null> {
  try {
    return await QRCode.toDataURL(`https://www.grove.ng/${slug}`, {
      width: 240,
      margin: 2,
      color: { dark: "#12372A", light: lightHex },
    });
  } catch {
    return null;
  }
}

export async function renderGenericGroveShareCard(
  format: ShareCardFormat = "og"
): Promise<ImageResponse> {
  const { width, height } = SHARE_CARD_FORMATS[format];
  const fonts = getLocalFonts();
  const photoUri = await getCardPhotoDataUri(null, 5, 520, 520);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFF5E1",
          padding: format === "story" ? "100px 64px" : "48px 56px",
          gap: "24px",
        }}
      >
        <GroveLogoWordmark fontSize={format === "story" ? 64 : 48} textColor="#12372A" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoUri}
          alt=""
          width={380}
          height={380}
          style={{
            width: "380px",
            height: "380px",
            objectFit: "cover",
            objectPosition: "bottom center",
            borderRadius: "28px",
            border: "4px solid #12372A",
          }}
        />
        <span
          style={{
            fontFamily: "Fraunces",
            fontWeight: 600,
            fontSize: format === "story" ? "52px" : "36px",
            color: "#12372A",
            textAlign: "center",
          }}
        >
          Collect gifts, support and contributions with one link.
        </span>
      </div>
    ),
    {
      width,
      height,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
      fonts: [
        { name: "Fraunces", data: fonts.frauncesSemiBold, style: "normal", weight: 600 },
        { name: "FrauncesLogo", data: fonts.frauncesExtraBold, style: "normal", weight: 800 },
        { name: "Figtree", data: fonts.figtreeBold, style: "normal", weight: 700 },
      ],
    }
  );
}

export async function renderShareCard(params: {
  template?: ShareCardTemplate | null;
  accent?: ShareCardAccent | null;
  kind?: TreeKind | null;
  format: ShareCardFormat;
  data: PublicTreePayload;
  caption?: string | null;
}): Promise<ImageResponse> {
  const template: ShareCardTemplate =
    params.template === "photo" ? "photo" : "blocks";
  const accentKey: ShareCardAccent =
    params.accent && params.accent in SHARE_CARD_ACCENTS
      ? params.accent
      : "forest";
  const accent = SHARE_CARD_ACCENTS[accentKey];

  const payload: PublicTreePayload =
    params.kind && params.kind !== params.data.tree.kind
      ? { ...params.data, tree: { ...params.data.tree, kind: params.kind } }
      : params.data;

  const model = buildShareCardModel(payload, { caption: params.caption });
  const fonts = getLocalFonts();
  const metrics = getShareCardLayoutMetrics(template, params.format, model.kind);
  const photoDims = { w: metrics.photoW, h: metrics.photoH };

  const [photoDataUri, avatarDataUri, qrDataUri] = await Promise.all([
    getCardPhotoDataUri(
      payload.tree.cover_image_url,
      model.stageNumber,
      photoDims.w,
      photoDims.h
    ),
    getAvatarDataUri(payload.tree.avatar_url),
    params.format === "og"
      ? Promise.resolve(null)
      : getQrDataUri(payload.tree.slug, template === "blocks" ? "#FFF5E1" : "#FFFFFF"),
  ]);

  const cacheTag = `"${payload.tree.id}-${template}-${accent.id}-k${model.kind}-s${model.stageNumber}-p${model.goalPercent}-a${
    model.showAmounts ? 1 : 0
  }-c${(model.caption ?? "").length}-${params.format}"`;

  const headers = {
    "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600",
    ETag: cacheTag,
  };

  const fontList: Array<{
    name: string;
    data: Buffer;
    style: "normal";
    weight: 400 | 600 | 700 | 800;
  }> = [
    { name: "Fraunces", data: fonts.frauncesSemiBold, style: "normal", weight: 600 },
    { name: "FrauncesLogo", data: fonts.frauncesExtraBold, style: "normal", weight: 800 },
    { name: "Figtree", data: fonts.figtreeRegular, style: "normal", weight: 400 },
    { name: "Figtree", data: fonts.figtreeBold, style: "normal", weight: 700 },
    { name: "NotoSans", data: fonts.notoSans, style: "normal", weight: 700 },
  ];

  const renderer = TEMPLATE_REGISTRY[template] ?? renderBlocksTemplate;
  return renderer({
    format: params.format,
    model,
    accent,
    assets: { photoDataUri, avatarDataUri, qrDataUri },
    fonts: fontList,
    headers,
  });
}

export async function renderTreeShareCard(params: {
  payload: PublicTreePayload;
  format: ShareCardFormat;
  topGifterHandle: string | null;
  templateOverride?: ShareCardTemplate | null;
  accentOverride?: ShareCardAccent | null;
  captionOverride?: string | null;
}): Promise<ImageResponse> {
  return renderShareCard({
    template: params.templateOverride ?? params.payload.tree.card_template ?? "blocks",
    accent: params.accentOverride ?? params.payload.tree.card_accent ?? "forest",
    kind: params.payload.tree.kind,
    format: params.format,
    data: params.payload,
    caption:
      params.captionOverride !== undefined
        ? params.captionOverride
        : params.payload.tree.card_caption,
  });
}
