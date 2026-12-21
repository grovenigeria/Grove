export interface GrowthStageConfig {
  index: number;
  name: string;
  minBoxes: number;
  artSrc: string;
  canopyScale: number;
  extraFlowers: number;
  extraFruits: number;
}

export const GROWTH_STAGES: GrowthStageConfig[] = [
  {
    index: 0,
    name: "Sprout",
    minBoxes: 0,
    artSrc: "/Tree-growth-1.png",
    canopyScale: 0.86,
    extraFlowers: 0,
    extraFruits: 0,
  },
  {
    index: 1,
    name: "Seedling",
    minBoxes: 1,
    artSrc: "/Tree-growth-1.png",
    canopyScale: 0.91,
    extraFlowers: 2,
    extraFruits: 0,
  },
  {
    index: 2,
    name: "Sapling",
    minBoxes: 5,
    artSrc: "/Tree-growth-1.png",
    canopyScale: 0.95,
    extraFlowers: 3,
    extraFruits: 1,
  },
  {
    index: 3,
    name: "Young tree",
    minBoxes: 15,
    artSrc: "/Tree-growth-2.png",
    canopyScale: 0.99,
    extraFlowers: 4,
    extraFruits: 2,
  },
  {
    index: 4,
    name: "Mid-bloom",
    minBoxes: 30,
    artSrc: "/Tree-growth-2.png",
    canopyScale: 1.03,
    extraFlowers: 6,
    extraFruits: 3,
  },
  {
    index: 5,
    name: "Full tree",
    minBoxes: 60,
    artSrc: "/Tree-growth-3.png",
    canopyScale: 1.07,
    extraFlowers: 8,
    extraFruits: 4,
  },
  {
    index: 6,
    name: "Grand tree",
    minBoxes: 120,
    artSrc: "/Tree-growth-3.png",
    canopyScale: 1.11,
    extraFlowers: 10,
    extraFruits: 6,
  },
  {
    index: 7,
    name: "Ancient tree",
    minBoxes: 250,
    artSrc: "/Tree-growth-3.png",
    canopyScale: 1.15,
    extraFlowers: 12,
    extraFruits: 8,
  },
];

export function getGrowthStage(totalBoxes: number): GrowthStageConfig {
  const boxes = Math.max(0, Math.floor(totalBoxes));
  let matched = GROWTH_STAGES[0];
  for (const stage of GROWTH_STAGES) {
    if (boxes >= stage.minBoxes) {
      matched = stage;
    }
  }
  return matched;
}

export function getNextGrowthStage(totalBoxes: number): GrowthStageConfig | null {
  const current = getGrowthStage(totalBoxes);
  return GROWTH_STAGES[current.index + 1] ?? null;
}

/**
 * Past the final stage (250 boxes), tree keeps scaling logarithmically without cap.
 */
export function getTreeScale(totalBoxes: number): number {
  const stage = getGrowthStage(totalBoxes);
  if (totalBoxes <= 250) {
    return stage.canopyScale;
  }
  const extra = Math.log10(1 + (totalBoxes - 250) / 100) * 0.08;
  return Number((stage.canopyScale + extra).toFixed(4));
}

/**
 * Plants 1 small sapling around the main tree per 100 boxes past 250, up to 12 saplings.
 */
export function getGroveSaplingCount(totalBoxes: number): number {
  if (totalBoxes <= 250) return 0;
  return Math.min(12, Math.floor((totalBoxes - 250) / 100));
}
