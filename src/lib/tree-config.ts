import {
  getMaxBoxesPerGift,
  getMaxUnitPriceKobo,
  getMinCustomAmountKobo,
  getMinUnitPriceKobo,
  getPlatformFeePercent,
} from "./env";
import type { ItemIconId, TreeKind } from "./types";

export const TREE_KINDS: Array<{
  id: TreeKind;
  label: string;
  description: string;
  defaultCta: string;
}> = [
  {
    id: "gift",
    label: "Gifts",
    description: "Collect gifts and personal notes for someone or an occasion.",
    defaultCta: "Drop a gift box",
  },
  {
    id: "support",
    label: "Support",
    description: "Let fans and followers support your work with tips and messages.",
    defaultCta: "Support me",
  },
  {
    id: "fundraiser",
    label: "Fundraiser",
    description: "Raise contributions toward a shared goal or project.",
    defaultCta: "Contribute",
  },
];

export const DEFAULT_CTA_BY_KIND: Record<TreeKind, string> = {
  gift: "Drop a gift box",
  support: "Support me",
  fundraiser: "Contribute",
};

export const SAFE_ITEM_ICONS: Array<{ id: ItemIconId; label: string }> = [
  { id: "gift", label: "Gift box" },
  { id: "coffee", label: "Coffee" },
  { id: "utensils", label: "Jollof / Meal" },
  { id: "heart", label: "Heart" },
  { id: "hand-coins", label: "Sadaqah / Support" },
  { id: "sprout", label: "Sprout" },
  { id: "book", label: "Book" },
  { id: "music", label: "Music" },
];

export function isValidItemIcon(icon: string): icon is ItemIconId {
  return SAFE_ITEM_ICONS.some((item) => item.id === icon);
}

export function getDefaultCtaForKind(kind: TreeKind | undefined): string {
  if (kind && DEFAULT_CTA_BY_KIND[kind]) {
    return DEFAULT_CTA_BY_KIND[kind];
  }
  return DEFAULT_CTA_BY_KIND.gift;
}

export function resolveTreeCta(
  kind: TreeKind | undefined,
  customCta?: string | null
): string {
  const trimmed = customCta?.trim();
  if (trimmed && trimmed.length > 0) return trimmed;
  return getDefaultCtaForKind(kind);
}

export function pluralize(
  count: number,
  singular: string,
  plural?: string
): string {
  if (count === 1) return singular;
  if (plural) return plural;
  const lower = singular.toLowerCase();
  if (
    lower.endsWith("x") ||
    lower.endsWith("s") ||
    lower.endsWith("z") ||
    lower.endsWith("ch") ||
    lower.endsWith("sh")
  ) {
    return `${singular}es`;
  }
  return `${singular}s`;
}

export function formatTreeCountLabel(params: {
  count: number;
  kind?: TreeKind;
  itemName?: string | null;
}): string {
  const { count, kind = "gift", itemName } = params;
  const trimmed = itemName?.trim();
  if (trimmed && trimmed.toLowerCase() !== "gift box") {
    return `${count} ${pluralize(count, trimmed)}`;
  }
  if (kind === "support") {
    return `${count} ${pluralize(count, "supporter", "supporters")}`;
  }
  if (kind === "fundraiser") {
    return `${count} ${pluralize(count, "contributor", "contributors")}`;
  }
  return `${count} ${pluralize(count, "gift box", "gift boxes")}`;
}

export function getEmptyStagePrompt(kind?: TreeKind): string {
  if (kind === "support") return "Be the first to support";
  if (kind === "fundraiser") return "Be the first to contribute";
  return "Be the first to drop a gift box";
}

export function getTapOrnamentHint(kind?: TreeKind): string {
  if (kind === "support") return "Tap an ornament to read a supporter note";
  if (kind === "fundraiser") return "Tap an ornament to read a contributor note";
  return "Tap an ornament to read a note";
}

export function normalizeQuickPicks(
  picks: number[] | null | undefined,
  maxUnits = getMaxBoxesPerGift()
): number[] {
  if (!Array.isArray(picks) || picks.length === 0) {
    return [1, 3, 5, 10].filter((n) => n <= maxUnits);
  }
  const unique = Array.from(
    new Set(
      picks
        .map((n) => Math.floor(Number(n)))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= maxUnits)
    )
  ).sort((a, b) => a - b);
  return unique.length > 0 ? unique.slice(0, 6) : [1, 3, 5, 10];
}

export interface ComputeGiftMoneyInput {
  unitPriceKobo: number;
  quantity?: number;
  customAmountKobo?: number | null;
  allowCustomAmount: boolean;
  maxUnits?: number;
  feePercent?: number;
  minUnitPriceKobo?: number;
  maxUnitPriceKobo?: number;
  minCustomAmountKobo?: number;
}

export interface ComputeGiftMoneyResult {
  ok: true;
  amountKobo: number;
  unitAmountKobo: number;
  quantity: number;
  customAmountKobo: number | null;
  feeKobo: number;
  chargeKobo: number;
  ownerCreditKobo: number;
}

export interface ComputeGiftMoneyError {
  ok: false;
  error: string;
}

/**
 * Computes gift/contribution amounts strictly on the server.
 *
 * Custom amount -> tree growth unit mapping:
 * When a contributor enters a custom amount (e.g. ₦3,500 on a ₦1,000/unit tree),
 * `customAmountKobo` is stored verbatim as `amount_kobo` (and `custom_amount_kobo`),
 * the platform fee (`feePercent`%) is added on top, and the owner receives the full
 * `customAmountKobo`. For tree visual growth ONLY, `quantity` is mapped as:
 *   units = clamp(floor(customAmountKobo / unitPriceKobo), 1, maxUnits)
 */
export function computeGiftMoney(
  input: ComputeGiftMoneyInput
): ComputeGiftMoneyResult | ComputeGiftMoneyError {
  const minUnit = input.minUnitPriceKobo ?? getMinUnitPriceKobo();
  const maxUnit = input.maxUnitPriceKobo ?? getMaxUnitPriceKobo();
  const minCustom = input.minCustomAmountKobo ?? getMinCustomAmountKobo();
  const maxUnits = input.maxUnits ?? getMaxBoxesPerGift();
  const feePercent = input.feePercent ?? getPlatformFeePercent();

  const unitPriceKobo = Math.floor(Number(input.unitPriceKobo));
  if (
    !Number.isFinite(unitPriceKobo) ||
    unitPriceKobo < minUnit ||
    unitPriceKobo > maxUnit
  ) {
    return {
      ok: false,
      error: `Unit price must be between ₦${(minUnit / 100).toLocaleString()} and ₦${(maxUnit / 100).toLocaleString()}.`,
    };
  }

  let amountKobo: number;
  let quantity: number;
  let customAmountKobo: number | null = null;

  if (
    input.customAmountKobo !== undefined &&
    input.customAmountKobo !== null
  ) {
    if (!input.allowCustomAmount) {
      return {
        ok: false,
        error: "Custom amounts are not enabled for this page.",
      };
    }
    const rawCustom = Math.floor(Number(input.customAmountKobo));
    const maxCustomKobo = maxUnit * maxUnits;
    if (
      !Number.isFinite(rawCustom) ||
      rawCustom < minCustom ||
      rawCustom > maxCustomKobo
    ) {
      return {
        ok: false,
        error: `Custom amount must be between ₦${(minCustom / 100).toLocaleString()} and ₦${(maxCustomKobo / 100).toLocaleString()}.`,
      };
    }
    amountKobo = rawCustom;
    customAmountKobo = rawCustom;
    quantity = Math.max(1, Math.min(maxUnits, Math.floor(rawCustom / unitPriceKobo)));
  } else {
    const qty = Math.floor(Number(input.quantity ?? 1));
    if (!Number.isInteger(qty) || qty < 1 || qty > maxUnits) {
      return {
        ok: false,
        error: `Choose between 1 and ${maxUnits} units.`,
      };
    }
    quantity = qty;
    amountKobo = unitPriceKobo * qty;
  }

  const feeKobo = Math.round((amountKobo * feePercent) / 100);
  const chargeKobo = amountKobo + feeKobo;

  return {
    ok: true,
    amountKobo,
    unitAmountKobo: unitPriceKobo,
    quantity,
    customAmountKobo,
    feeKobo,
    chargeKobo,
    ownerCreditKobo: amountKobo,
  };
}

export function computeGoalProgress(params: {
  totalRaisedKobo: number | null;
  goalAmountKobo: number | null;
}): {
  percent: number;
  remainingKobo: number;
  reached: boolean;
} {
  const raised = Math.max(0, Number(params.totalRaisedKobo ?? 0));
  const goal = Math.max(0, Number(params.goalAmountKobo ?? 0));
  if (goal <= 0) {
    return { percent: 0, remainingKobo: 0, reached: false };
  }
  const percent = Math.min(100, Math.round((raised / goal) * 100));
  const remainingKobo = Math.max(0, goal - raised);
  return {
    percent,
    remainingKobo,
    reached: raised >= goal,
  };
}
