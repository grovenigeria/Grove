import { describe, expect, it } from "vitest";
import {
  computeOwnerAvailableBalanceKobo,
  getGiftOwnerReceivesKobo,
  getGiftPaidKobo,
} from "@/lib/owner-balance";

describe("owner balance from per-gift stored amounts", () => {
  it("computes old-rule gift as ₦960 (₦1,000 paid - ₦40 fee)", () => {
    const oldGift = {
      amount_kobo: 100_000,
      charge_kobo: 100_000,
      fee_kobo: 4_000,
    };
    expect(getGiftPaidKobo(oldGift)).toBe(100_000);
    expect(getGiftOwnerReceivesKobo(oldGift)).toBe(96_000);
  });

  it("computes new-rule gift as ₦1,000 (₦1,040 paid - ₦40 fee)", () => {
    const newGift = {
      amount_kobo: 100_000,
      charge_kobo: 104_000,
      fee_kobo: 4_000,
    };
    expect(getGiftPaidKobo(newGift)).toBe(104_000);
    expect(getGiftOwnerReceivesKobo(newGift)).toBe(100_000);
  });

  it("computes mixed balance (₦960 + ₦1,000 = ₦1,960), deducts pending/paid payouts, and restores on reject", () => {
    const gifts = [
      { amount_kobo: 100_000, charge_kobo: 100_000, fee_kobo: 4_000 }, // ₦960
      { amount_kobo: 100_000, charge_kobo: 104_000, fee_kobo: 4_000 }, // ₦1,000
    ];

    expect(computeOwnerAvailableBalanceKobo(gifts, [])).toBe(196_000);
    expect(
      computeOwnerAvailableBalanceKobo(gifts, [
        { amount_kobo: 96_000, status: "paid" },
      ])
    ).toBe(100_000);

    // Rejected payout restores the balance
    expect(
      computeOwnerAvailableBalanceKobo(gifts, [
        { amount_kobo: 196_000, status: "rejected" },
      ])
    ).toBe(196_000);

    // Balance can never go negative
    expect(
      computeOwnerAvailableBalanceKobo(gifts, [
        { amount_kobo: 250_000, status: "pending" },
      ])
    ).toBe(0);
  });
});
