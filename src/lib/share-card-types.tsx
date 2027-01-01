import type { ImageResponse } from "next/og";
import type { ShareCardAccent, ShareCardTemplate, TreeKind } from "@/lib/types";

export type ShareCardFormat = "og" | "story" | "square";

export const SHARE_CARD_FORMATS: Record<
  ShareCardFormat,
  { width: number; height: number }
> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

export interface ShareCardAccentConfig {
  id: ShareCardAccent;
  label: string;
  hex: string;
  rgb: string;
  textHex: string;
  buttonHex: string;
  buttonTextHex: string;
}

export const SHARE_CARD_ACCENTS: Record<ShareCardAccent, ShareCardAccentConfig> = {
  forest: {
    id: "forest",
    label: "Forest",
    hex: "#12372A",
    rgb: "18, 55, 42",
    textHex: "#FFF5E1",
    buttonHex: "#FF6B35",
    buttonTextHex: "#12372A",
  },
  tangerine: {
    id: "tangerine",
    label: "Tangerine",
    hex: "#FF6B35",
    rgb: "255, 107, 53",
    textHex: "#12372A",
    buttonHex: "#12372A",
    buttonTextHex: "#FFF5E1",
  },
  plum: {
    id: "plum",
    label: "Plum",
    hex: "#4A1E4D",
    rgb: "74, 30, 77",
    textHex: "#FFF5E1",
    buttonHex: "#FF6B35",
    buttonTextHex: "#12372A",
  },
  ocean: {
    id: "ocean",
    label: "Ocean",
    hex: "#0F4C5C",
    rgb: "15, 76, 92",
    textHex: "#FFF5E1",
    buttonHex: "#FF6B35",
    buttonTextHex: "#12372A",
  },
  charcoal: {
    id: "charcoal",
    label: "Charcoal",
    hex: "#1E2022",
    rgb: "30, 32, 34",
    textHex: "#FFF5E1",
    buttonHex: "#FF6B35",
    buttonTextHex: "#12372A",
  },
};

export const SHARE_CARD_TEMPLATES: ReadonlyArray<{
  id: ShareCardTemplate;
  label: string;
  description: string;
}> = [
  {
    id: "blocks",
    label: "Colour Blocks",
    description: "Bold colour header, framed photo, and footer CTA.",
  },
  {
    id: "photo",
    label: "Full-Bleed Photo",
    description: "Edge-to-edge photo with an accent fade at the bottom.",
  },
];

export interface ShareCardModel {
  kind: TreeKind;
  kindLabel: string;
  kindUpperLabel: string;
  title: string;
  ownerName: string;
  username: string;
  handleChip: string;
  ownerInitial: string;
  headline: string;
  caption: string | null;
  subCopy: string;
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

export interface ShareCardTemplateAssets {
  photoDataUri: string;
  avatarDataUri: string | null;
  qrDataUri: string | null;
}

export interface ShareCardTemplateProps {
  format: ShareCardFormat;
  model: ShareCardModel;
  accent: ShareCardAccentConfig;
  assets: ShareCardTemplateAssets;
  fonts: Array<{ name: string; data: Buffer; style: "normal"; weight: 400 | 700 }>;
  headers: Record<string, string>;
}

export type ShareCardTemplateRenderer = (
  props: ShareCardTemplateProps
) => ImageResponse;

export function getTitleFontSize(title: string, baseSize: number): number {
  if (title.length > 36) return Math.round(baseSize * 0.72);
  if (title.length > 26) return Math.round(baseSize * 0.84);
  return baseSize;
}

export interface ShareCardLayoutMetrics {
  headerHeight: number;
  middleHeight: number;
  footerHeight: number;
  kickerSize: number;
  captionSize: number;
  fundraiserPercentSize: number;
  linkSize: number;
  descriptionSize: number;
  buttonSize: number;
  creditSize: number;
  qrSize: number;
  photoW: number;
  photoH: number;
}

export function getShareCardLayoutMetrics(
  template: ShareCardTemplate,
  format: ShareCardFormat,
  kind: TreeKind
): ShareCardLayoutMetrics {
  if (format === "story") {
    return {
      headerHeight: 634,
      middleHeight: 960,
      footerHeight: 326,
      kickerSize: 38,
      captionSize: 34,
      fundraiserPercentSize: 44,
      linkSize: 52,
      descriptionSize: 38,
      buttonSize: 49,
      creditSize: 33,
      qrSize: template === "blocks" ? 165 : 184,
      photoW:
        template === "blocks"
          ? kind === "support"
            ? 640
            : kind === "fundraiser"
              ? 880
              : 534
          : 1080,
      photoH:
        template === "blocks"
          ? kind === "support"
            ? 640
            : kind === "fundraiser"
              ? 480
              : 609
          : 1920,
    };
  }
  if (format === "square") {
    return {
      headerHeight: 324,
      middleHeight: 486,
      footerHeight: 270,
      kickerSize: 30,
      captionSize: 30,
      fundraiserPercentSize: 32,
      linkSize: 36,
      descriptionSize: 30,
      buttonSize: 38,
      creditSize: 30,
      qrSize: 156,
      photoW: template === "blocks" ? (kind === "fundraiser" ? 440 : 400) : 1080,
      photoH: template === "blocks" ? (kind === "fundraiser" ? 300 : 420) : 1080,
    };
  }
  return {
    headerHeight: 630,
    middleHeight: 630,
    footerHeight: 0,
    kickerSize: 20,
    captionSize: 24,
    fundraiserPercentSize: 20,
    linkSize: 26,
    descriptionSize: 20,
    buttonSize: 26,
    creditSize: 16,
    qrSize: 0,
    photoW: template === "blocks" ? 444 : 520,
    photoH: template === "blocks" ? 574 : 630,
  };
}

export function GroveLogoWordmark({
  fontSize = 44,
  textColor = "#FFF5E1",
}: {
  fontSize?: number;
  textColor?: string;
}) {
  const ornSize = Math.round(fontSize * 0.74);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        fontFamily: "Caprasimo",
        fontSize: `${fontSize}px`,
        lineHeight: 1,
        color: textColor,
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
          fill="#7ED68B"
          stroke="#12372A"
          strokeWidth="2.2"
        />
        <path
          d="M18 3 C17.5 6, 18 9, 18 12"
          stroke="#12372A"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
        <circle
          cx="18"
          cy="25"
          r="12.5"
          fill="#FF6B35"
          stroke="#12372A"
          strokeWidth="2.6"
        />
        <path
          d="M12.5 20 C13.5 17, 16 16, 18 16.5"
          stroke="#FFF5E1"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <span>ve</span>
    </div>
  );
}
