import { afterEach, describe, expect, it } from "vitest";
import {
  computeGiftMoney,
  computeGoalProgress,
  getDefaultCtaForKind,
  normalizeQuickPicks,
} from "@/lib/tree-config";
import {
  getMaxUnitPriceNaira,
  getMinCustomAmountNaira,
  getMinUnitPriceNaira,
} from "@/lib/env";

describe("general collect-money platform (Phase B)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("maps purposes (gift, support, fundraiser) to default CTA wording", () => {
    expect(getDefaultCtaForKind("gift")).toBe("Drop a gift box");
    expect(getDefaultCtaForKind("support")).toBe("Support me");
    expect(getDefaultCtaForKind("fundraiser")).toBe("Contribute");
  });

  it("enforces unit price range from env MIN_UNIT_PRICE_NAIRA and MAX_UNIT_PRICE_NAIRA", () => {
    process.env.MIN_UNIT_PRICE_NAIRA = "500";
    process.env.MAX_UNIT_PRICE_NAIRA = "100000";
    expect(getMinUnitPriceNaira()).toBe(500);
    expect(getMaxUnitPriceNaira()).toBe(100000);

    const tooLow = computeGiftMoney({
      unitPriceKobo: 40000,
      quantity: 1,
      allowCustomAmount: false,
    });
    expect(tooLow.ok).toBe(false);

    const tooHigh = computeGiftMoney({
      unitPriceKobo: 15000000,
      quantity: 1,
      allowCustomAmount: false,
    });
    expect(tooHigh.ok).toBe(false);
  });

  it("computes fee on top and credits the owner the full amount for unit-based gifts", () => {
    const res = computeGiftMoney({
      unitPriceKobo: 250000, // ₦2,500 per unit
      quantity: 3,
      allowCustomAmount: false,
      feePercent: 4,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.amountKobo).toBe(750000); // ₦7,500
    expect(res.feeKobo).toBe(30000); // 4% = ₦300
    expect(res.chargeKobo).toBe(780000); // ₦7,800 paid by contributor
    expect(res.ownerCreditKobo).toBe(750000); // owner receives full ₦7,500
    expect(res.quantity).toBe(3);
  });

  it("computes custom amounts, enforces min custom amount, and maps to growth units", () => {
    process.env.MIN_CUSTOM_AMOUNT_NAIRA = "500";
    expect(getMinCustomAmountNaira()).toBe(500);

    const disabled = computeGiftMoney({
      unitPriceKobo: 100000,
      customAmountKobo: 250000,
      allowCustomAmount: false,
    });
    expect(disabled.ok).toBe(false);

    const belowMin = computeGiftMoney({
      unitPriceKobo: 100000,
      customAmountKobo: 40000,
      allowCustomAmount: true,
    });
    expect(belowMin.ok).toBe(false);

    const valid = computeGiftMoney({
      unitPriceKobo: 100000, // ₦1,000 unit
      customAmountKobo: 350000, // ₦3,500 custom contribution
      allowCustomAmount: true,
      feePercent: 4,
      maxUnits: 200,
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    expect(valid.amountKobo).toBe(350000);
    expect(valid.customAmountKobo).toBe(350000);
    expect(valid.feeKobo).toBe(14000);
    expect(valid.chargeKobo).toBe(364000);
    expect(valid.ownerCreditKobo).toBe(350000);
    expect(valid.quantity).toBe(3); // floor(3500 / 1000) = 3 growth units
  });

  it("computes fundraiser goal progress accurately", () => {
    expect(
      computeGoalProgress({ totalRaisedKobo: 250000, goalAmountKobo: 1000000 })
    ).toEqual({
      percent: 25,
      remainingKobo: 750000,
      reached: false,
    });

    expect(
      computeGoalProgress({ totalRaisedKobo: 1200000, goalAmountKobo: 1000000 })
    ).toEqual({
      percent: 100,
      remainingKobo: 0,
      reached: true,
    });
  });

  it("normalizes quick picks within maxUnits", () => {
    expect(normalizeQuickPicks([10, 1, 5, 5, 300], 200)).toEqual([1, 5, 10]);
    expect(normalizeQuickPicks(null, 200)).toEqual([1, 3, 5, 10]);
  });
});
