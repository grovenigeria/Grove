export interface GrowthStageConfig {
  index: number;
  stageNumber: number;
  name: string;
  minBoxes: number;
  artSrc: string;
  canopyScale: number;
}

export const GROWTH_STAGES: GrowthStageConfig[] = [
  {
    index: 0,
    stageNumber: 1,
    name: "Sprout",
    minBoxes: 0,
    artSrc: "/tree/stage-1.webp",
    canopyScale: 1.0,
  },
  {
    index: 1,
    stageNumber: 2,
    name: "Seedling",
    minBoxes: 1,
    artSrc: "/tree/stage-2.webp",
    canopyScale: 1.0,
  },
  {
    index: 2,
    stageNumber: 3,
    name: "Sapling",
    minBoxes: 5,
    artSrc: "/tree/stage-3.webp",
    canopyScale: 1.0,
  },
  {
    index: 3,
    stageNumber: 4,
    name: "Young tree",
    minBoxes: 15,
    artSrc: "/tree/stage-4.webp",
    canopyScale: 1.0,
  },
  {
    index: 4,
    stageNumber: 5,
    name: "Mid-bloom",
    minBoxes: 30,
    artSrc: "/tree/stage-5.webp",
    canopyScale: 1.0,
  },
  {
    index: 5,
    stageNumber: 6,
    name: "Full tree",
    minBoxes: 60,
    artSrc: "/tree/stage-6.webp",
    canopyScale: 1.0,
  },
  {
    index: 6,
    stageNumber: 7,
    name: "Grand tree",
    minBoxes: 120,
    artSrc: "/tree/stage-7.webp",
    canopyScale: 1.0,
  },
  {
    index: 7,
    stageNumber: 8,
    name: "Ancient tree",
    minBoxes: 250,
    artSrc: "/tree/stage-8.webp",
    canopyScale: 1.0,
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
 * Continuous scale (1.00 to 1.04) between thresholds, plus slow logarithmic scaling past stage 8.
 */
export function getTreeScale(totalBoxes: number): number {
  const boxes = Math.max(0, Math.floor(totalBoxes));
  const current = getGrowthStage(boxes);
  const next = getNextGrowthStage(boxes);

  if (!next) {
    const extra = Math.log10(1 + Math.max(0, boxes - current.minBoxes) / 250) * 0.04;
    return Number((1.0 + Math.min(0.08, extra)).toFixed(4));
  }

  const span = Math.max(1, next.minBoxes - current.minBoxes);
  const progress = Math.min(1, Math.max(0, (boxes - current.minBoxes) / span));
  return Number((1.0 + progress * 0.04).toFixed(4));
}

/**
 * Grove state past stage 8 (250+ boxes): small companion trees fade in around the main tree (capped at 12).
 */
export function getGroveSaplingCount(totalBoxes: number): number {
  if (totalBoxes <= 250) return 0;
  return Math.min(12, Math.max(1, Math.floor(Math.log2(1 + (totalBoxes - 250) / 80) * 2)));
}
