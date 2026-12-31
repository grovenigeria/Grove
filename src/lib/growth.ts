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

/**
 * Fundraiser growth thresholds (% of goal_amount_kobo) mapped onto the 8 stages.
 */
export const FUNDRAISER_STAGE_THRESHOLDS: readonly number[] = [0, 5, 15, 30, 50, 70, 90, 100];

export function getFundraiserStage(percent: number): GrowthStageConfig {
  const capped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  let matchedIdx = 0;
  for (let i = 0; i < FUNDRAISER_STAGE_THRESHOLDS.length; i++) {
    if (capped >= FUNDRAISER_STAGE_THRESHOLDS[i]) {
      matchedIdx = i;
    }
  }
  return GROWTH_STAGES[matchedIdx] ?? GROWTH_STAGES[0];
}

export interface ResolvedTreeGrowth {
  stage: GrowthStageConfig;
  nextStage: GrowthStageConfig | null;
  progressPct: number;
  isFundraiserGoalMode: boolean;
  goalPercent: number;
  goalReached: boolean;
  remainingBoxesToNext: number;
  remainingPercentToNext: number;
  nextStageThresholdPercent: number | null;
}

export function resolveTreeGrowth(params: {
  kind?: "gift" | "support" | "fundraiser" | string | null;
  totalBoxes: number;
  totalRaisedKobo?: number | null;
  goalAmountKobo?: number | null;
}): ResolvedTreeGrowth {
  const boxes = Math.max(0, Math.floor(params.totalBoxes || 0));
  const goal = Math.max(0, Number(params.goalAmountKobo ?? 0));
  const raised = Math.max(0, Number(params.totalRaisedKobo ?? 0));
  const isFundraiserGoalMode = params.kind === "fundraiser" && goal > 0;

  if (isFundraiserGoalMode) {
    const rawPercent = (raised / goal) * 100;
    const goalPercent = Math.max(0, Math.min(100, Math.round(rawPercent)));
    const goalReached = raised >= goal;
    const stage = goalReached ? GROWTH_STAGES[GROWTH_STAGES.length - 1] : getFundraiserStage(rawPercent);
    const nextStage = goalReached ? null : (GROWTH_STAGES[stage.index + 1] ?? null);
    const currentThreshold = FUNDRAISER_STAGE_THRESHOLDS[stage.index] ?? 0;
    const nextThreshold = nextStage ? (FUNDRAISER_STAGE_THRESHOLDS[nextStage.index] ?? 100) : null;
    const progressPct = goalReached
      ? 100
      : nextThreshold !== null
        ? Math.min(
            100,
            Math.max(
              rawPercent > 0 ? 4 : 0,
              Math.round(((rawPercent - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)) * 100)
            )
          )
        : 100;

    return {
      stage,
      nextStage,
      progressPct,
      isFundraiserGoalMode: true,
      goalPercent,
      goalReached,
      remainingBoxesToNext: 0,
      remainingPercentToNext: nextThreshold !== null ? Math.max(0, Math.ceil(nextThreshold - rawPercent)) : 0,
      nextStageThresholdPercent: nextThreshold,
    };
  }

  const stage = getGrowthStage(boxes);
  const nextStage = getNextGrowthStage(boxes);
  const progressPct = nextStage
    ? Math.min(
        100,
        Math.max(
          boxes > 0 ? 4 : 0,
          Math.round(((boxes - stage.minBoxes) / Math.max(1, nextStage.minBoxes - stage.minBoxes)) * 100)
        )
      )
    : 100;

  return {
    stage,
    nextStage,
    progressPct,
    isFundraiserGoalMode: false,
    goalPercent: 0,
    goalReached: false,
    remainingBoxesToNext: nextStage ? Math.max(0, nextStage.minBoxes - boxes) : 0,
    remainingPercentToNext: 0,
    nextStageThresholdPercent: null,
  };
}

export function getFundraiserDeadlineStatus(
  deadlineAt: string | null | undefined,
  nowMs = Date.now()
): {
  hasDeadline: boolean;
  isEnded: boolean;
  daysLeft: number;
  label: string | null;
} {
  if (!deadlineAt) {
    return { hasDeadline: false, isEnded: false, daysLeft: 0, label: null };
  }
  const parsed = Date.parse(deadlineAt);
  if (!Number.isFinite(parsed)) {
    return { hasDeadline: false, isEnded: false, daysLeft: 0, label: null };
  }
  const diffMs = parsed - nowMs;
  if (diffMs <= 0) {
    return { hasDeadline: true, isEnded: true, daysLeft: 0, label: "Ended" };
  }
  const daysLeft = Math.max(1, Math.ceil(diffMs / 86_400_000));
  return {
    hasDeadline: true,
    isEnded: false,
    daysLeft,
    label: daysLeft === 1 ? "1 day left" : `${daysLeft} days left`,
  };
}
