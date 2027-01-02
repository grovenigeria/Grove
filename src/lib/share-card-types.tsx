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
  fonts: Array<{ name: string; data: Buffer; style: "normal"; weight: 400 | 600 | 700 | 800 }>;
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
  headlineSize: number;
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
    if (template === "blocks") {
      if (kind === "support") {
        return {
          headerHeight: 914,
          middleHeight: 690,
          footerHeight: 316,
          kickerSize: 38,
          headlineSize: 112,
          captionSize: 34,
          fundraiserPercentSize: 55,
          linkSize: 55,
          descriptionSize: 41,
          buttonSize: 60,
          creditSize: 38,
          qrSize: 181,
          photoW: 782,
          photoH: 782,
        };
      }
      if (kind === "fundraiser") {
        return {
          headerHeight: 649,
          middleHeight: 970,
          footerHeight: 301,
          kickerSize: 38,
          headlineSize: 112,
          captionSize: 34,
          fundraiserPercentSize: 55,
          linkSize: 55,
          descriptionSize: 41,
          buttonSize: 60,
          creditSize: 38,
          qrSize: 150,
          photoW: 952,
          photoH: 442,
        };
      }
      return {
        headerHeight: 637,
        middleHeight: 964,
        footerHeight: 319,
        kickerSize: 38,
        headlineSize: 112,
        captionSize: 34,
        fundraiserPercentSize: 55,
        linkSize: 55,
        descriptionSize: 41,
        buttonSize: 60,
        creditSize: 38,
        qrSize: 190,
        photoW: 534,
        photoH: 611,
      };
    }

    return {
      headerHeight: 634,
      middleHeight: 960,
      footerHeight: 326,
      kickerSize: 38,
      headlineSize: 96,
      captionSize: 34,
      fundraiserPercentSize: 44,
      linkSize: 52,
      descriptionSize: 38,
      buttonSize: 49,
      creditSize: 33,
      qrSize: 184,
      photoW: 1080,
      photoH: 1920,
    };
  }
  if (format === "square") {
    return {
      headerHeight: 324,
      middleHeight: 486,
      footerHeight: 270,
      kickerSize: 30,
      headlineSize: 80,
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
    headlineSize: 80,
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

export interface StoryBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StoryBlocksLayout {
  header: StoryBox;
  middle: StoryBox;
  footer: StoryBox;
  photo: StoryBox;
  link: StoryBox;
  description: StoryBox | null;
  progressBar: StoryBox | null;
  statsPercent: StoryBox | null;
  statsAmounts: StoryBox | null;
  qr: StoryBox;
  button: StoryBox;
}

export const STORY_BLOCKS_LAYOUT: Record<TreeKind, StoryBlocksLayout> = {
  gift: {
    header: { x: 0, y: 0, w: 1080, h: 637 },
    middle: { x: 0, y: 637, w: 1080, h: 964 },
    footer: { x: 0, y: 1601, w: 1080, h: 319 },
    photo: { x: 273, y: 693, w: 534, h: 611 },
    link: { x: 58, y: 1354, w: 740, h: 64 },
    description: { x: 58, y: 1430, w: 780, h: 110 },
    progressBar: null,
    statsPercent: null,
    statsAmounts: null,
    qr: { x: 832, y: 1353, w: 190, h: 190 },
    button: { x: 58, y: 1657, w: 964, h: 138 },
  },
  support: {
    header: { x: 0, y: 0, w: 1080, h: 914 },
    middle: { x: 0, y: 914, w: 1080, h: 690 },
    footer: { x: 0, y: 1604, w: 1080, h: 316 },
    photo: { x: 149, y: 538, w: 782, h: 782 },
    link: { x: 58, y: 1360, w: 740, h: 64 },
    description: { x: 58, y: 1430, w: 780, h: 110 },
    progressBar: null,
    statsPercent: null,
    statsAmounts: null,
    qr: { x: 841, y: 1360, w: 181, h: 181 },
    button: { x: 58, y: 1661, w: 964, h: 138 },
  },
  fundraiser: {
    header: { x: 0, y: 0, w: 1080, h: 649 },
    middle: { x: 0, y: 649, w: 1080, h: 970 },
    footer: { x: 0, y: 1619, w: 1080, h: 301 },
    photo: { x: 64, y: 707, w: 952, h: 442 },
    progressBar: { x: 64, y: 1210, w: 952, h: 39 },
    statsPercent: { x: 64, y: 1279, w: 952, h: 64 },
    statsAmounts: { x: 64, y: 1356, w: 952, h: 48 },
    link: { x: 64, y: 1479, w: 760, h: 64 },
    description: null,
    qr: { x: 866, y: 1430, w: 150, h: 150 },
    button: { x: 64, y: 1678, w: 952, h: 145 },
  },
};

export function GroveLogoWordmark({
  fontSize = 72,
  textColor = "#FFF5E1",
}: {
  fontSize?: number;
  textColor?: string;
}) {
  const diameter = Math.round(fontSize * 0.56);
  const svgW = Math.round(diameter * 1.08);
  const svgH = Math.round(diameter * 1.32);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        fontFamily: "FrauncesLogo",
        fontWeight: 800,
        fontSize: `${fontSize}px`,
        lineHeight: 1,
        color: textColor,
        letterSpacing: "0em",
      }}
    >
      <span>Gr</span>
      <svg
        width={svgW}
        height={svgH}
        viewBox="0 0 40 48"
        style={{ marginTop: `${Math.round(fontSize * 0.04)}px` }}
      >
        <path
          d="M20 13 C22 7, 28 6, 30 9 C28 13, 23 14, 20 13 Z"
          fill="#3F9B4F"
        />
        <path
          d="M19 6 C19 9, 19.5 11.5, 20 14"
          stroke="#12372A"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="20" cy="30" r="16" fill="#FF6B35" />
      </svg>
      <span>ve</span>
    </div>
  );
}
