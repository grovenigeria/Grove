import type { TreeThemeId } from "./types";

export interface ThemeConfig {
  id: TreeThemeId;
  name: string;
  tagline: string;
  bgCream: string;
  canopyPrimary: string;
  canopyDeep: string;
  accent: string;
  textColor: string;
}

export const TREE_THEMES: Record<TreeThemeId, ThemeConfig> = {
  pop: {
    id: "pop",
    name: "Pop",
    tagline: "Warm cream + tangerine",
    bgCream: "#FFF8E7",
    canopyPrimary: "#9DBF9E",
    canopyDeep: "#7AA37B",
    accent: "#FF6B35",
    textColor: "#111111",
  },
  calm: {
    id: "calm",
    name: "Calm",
    tagline: "Off-white + sage for weddings & memorials",
    bgCream: "#FAF9F6",
    canopyPrimary: "#9DBF9E",
    canopyDeep: "#7AA37B",
    accent: "#7AA37B",
    textColor: "#111111",
  },
  festive: {
    id: "festive",
    name: "Forest",
    tagline: "Deep green + gold for milestones & celebrations",
    bgCream: "#0F2E1E",
    canopyPrimary: "#2E6B47",
    canopyDeep: "#1D4B30",
    accent: "#FFD93D",
    textColor: "#FFF8E7",
  },
  "grove-classic": {
    id: "grove-classic",
    name: "Pop",
    tagline: "Warm cream + tangerine",
    bgCream: "#FFF8E7",
    canopyPrimary: "#9DBF9E",
    canopyDeep: "#7AA37B",
    accent: "#FF6B35",
    textColor: "#111111",
  },
  "sunset-pop": {
    id: "sunset-pop",
    name: "Calm",
    tagline: "Off-white + sage for weddings & memorials",
    bgCream: "#FAF9F6",
    canopyPrimary: "#9DBF9E",
    canopyDeep: "#7AA37B",
    accent: "#7AA37B",
    textColor: "#111111",
  },
  "berry-electric": {
    id: "berry-electric",
    name: "Forest",
    tagline: "Deep green + gold for milestones & celebrations",
    bgCream: "#0F2E1E",
    canopyPrimary: "#2E6B47",
    canopyDeep: "#1D4B30",
    accent: "#FFD93D",
    textColor: "#FFF8E7",
  },
};

export const DEFAULT_TIERS = [
  { label: "Leaf", amount_naira: 500, ornament_type: "leaf" as const },
  { label: "Lantern", amount_naira: 1000, ornament_type: "lantern" as const },
  { label: "Fruit", amount_naira: 2000, ornament_type: "fruit" as const },
  { label: "Heart", amount_naira: 5000, ornament_type: "heart" as const },
];
