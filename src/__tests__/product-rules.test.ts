import { describe, expect, it, afterEach } from "vitest";
import { FIXED_BOX_PRICE_KOBO, getPlatformFeePercent } from "@/lib/env";
import { isValidUsername } from "@/lib/security";
import { isBlockedSlugOrTitle } from "@/lib/blocklist";

describe("Product rules: fixed box price, fee env, and username validation", () => {
  const originalFee = process.env.PLATFORM_FEE_PERCENT;

  afterEach(() => {
    if (originalFee === undefined) {
      delete process.env.PLATFORM_FEE_PERCENT;
    } else {
      process.env.PLATFORM_FEE_PERCENT = originalFee;
    }
  });

  it("fixes box price at ₦1,000 (100,000 kobo) and reads PLATFORM_FEE_PERCENT from env", () => {
    expect(FIXED_BOX_PRICE_KOBO).toBe(100_000);

    process.env.PLATFORM_FEE_PERCENT = "5";
    const feePct = getPlatformFeePercent();
    expect(feePct).toBe(5);

    const qty = 3;
    const baseKobo = qty * FIXED_BOX_PRICE_KOBO;
    const feeKobo = Math.round((baseKobo * feePct) / 100);
    expect(baseKobo).toBe(300_000);
    expect(feeKobo).toBe(15_000);
    expect(baseKobo + feeKobo).toBe(315_000);
  });

  it("validates 3-30 char usernames with lowercase letters, numbers, - and _", () => {
    expect(isValidUsername("ada_lovelace-1")).toBe(true);
    expect(isValidUsername("abc")).toBe(true);
    expect(isValidUsername("a".repeat(30))).toBe(true);

    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("a".repeat(31))).toBe(false);
    expect(isValidUsername("Ada")).toBe(false);
    expect(isValidUsername("ada lovelace")).toBe(false);
  });

  it("blocks all reserved route words", () => {
    const reserved = [
      "admin",
      "login",
      "signin",
      "signup",
      "pricing",
      "api",
      "dashboard",
      "new",
      "demo",
      "leaderboard",
      "dev",
      "auth",
    ];
    for (const word of reserved) {
      expect(isBlockedSlugOrTitle(word)).not.toBeNull();
    }
  });
});
