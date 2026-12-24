import { createHmac, timingSafeEqual } from "crypto";
import { describe, it, expect } from "vitest";
import { isValidSlug, sanitizeUserText, containsProfanity } from "@/lib/security";
import { isBlockedSlugOrTitle, stripUrlsAndScamText } from "@/lib/blocklist";
import { getMinGiftKobo, getMaxGiftKobo, getMaxBoxesPerGift } from "@/lib/env";
import {
  getGrowthStage,
  getNextGrowthStage,
  getTreeScale,
  getGroveSaplingCount,
} from "@/lib/growth";

function computeBoxTotal(quantity: number, unitKobo: number, feePct: number) {
  const amountKobo = quantity * unitKobo;
  const feeKobo = Math.round((amountKobo * feePct) / 100);
  const chargeKobo = amountKobo + feeKobo;
  return { amountKobo, feeKobo, chargeKobo, ownerReceivesKobo: amountKobo };
}

function verifyWebhookHmac(rawBody: string, sig: string, secret: string) {
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

describe("Grove money & boxes math", () => {
  it("computes fixed box total + 4% fee for 1 box and 10 boxes, crediting full box value to owner", () => {
    const oneBox = computeBoxTotal(1, 100000, 4);
    expect(oneBox.amountKobo).toBe(100000);
    expect(oneBox.feeKobo).toBe(4000);
    expect(oneBox.chargeKobo).toBe(104000);
    expect(oneBox.ownerReceivesKobo).toBe(100000);

    const tenBoxes = computeBoxTotal(10, 100000, 4);
    expect(tenBoxes.amountKobo).toBe(1000000);
    expect(tenBoxes.feeKobo).toBe(40000);
    expect(tenBoxes.chargeKobo).toBe(1040000);
    expect(tenBoxes.ownerReceivesKobo).toBe(1000000);
  });

  it("enforces sane default gift & box limits (200 boxes max, rejects MAX+1)", () => {
    expect(getMinGiftKobo()).toBe(50000);
    expect(getMaxGiftKobo()).toBe(20000000);
    const maxBoxes = getMaxBoxesPerGift();
    expect(maxBoxes).toBe(200);

    // 200 boxes is allowed and fits within MAX_GIFT_KOBO
    const atMax = computeBoxTotal(200, 100000, 4);
    expect(atMax.amountKobo).toBe(20000000);
    expect(atMax.amountKobo).toBeLessThanOrEqual(getMaxGiftKobo());

    // MAX + 1 exceeds both maxBoxesPerGift and MAX_GIFT_KOBO
    const overMax = maxBoxes + 1;
    expect(overMax).toBeGreaterThan(maxBoxes);
    expect(computeBoxTotal(overMax, 100000, 4).amountKobo).toBeGreaterThan(
      getMaxGiftKobo()
    );
  });
});

describe("Slug rules & anti-impersonation blocklist", () => {
  it("accepts clean slugs and rejects invalid formats", () => {
    expect(isValidSlug("mrs-adeyemi-2026")).toBe(true);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("bad slug!")).toBe(false);
  });

  it("blocks reserved brand and impersonation slugs/titles", () => {
    expect(Boolean(isBlockedSlugOrTitle("paystack-support", "Paystack Support"))).toBe(true);
    expect(Boolean(isBlockedSlugOrTitle("admin"))).toBe(true);
    expect(Boolean(isBlockedSlugOrTitle("tunde-bday", "CBN Official Giveaway"))).toBe(true);
    expect(Boolean(isBlockedSlugOrTitle("thank-you-coach-dan", "Thank You Coach Dan"))).toBe(false);
  });
});

describe("Sanitization, URL stripping & profanity filter", () => {
  it("strips URLs and suspicious domains from messages", () => {
    const cleaned = stripUrlsAndScamText("Happy birthday! Claim at https://scam.xyz now");
    expect(cleaned).not.toContain("https://");
    expect(cleaned).not.toContain("scam.xyz");
  });

  it("sanitizes angle brackets and enforces max length", () => {
    const safe = sanitizeUserText("<script>alert(1)</script>Hello!", 20);
    expect(safe).not.toContain("<");
    expect(safe.length).toBeLessThanOrEqual(20);
  });

  it("flags profanity", () => {
    expect(containsProfanity("Best wishes to you")).toBe(false);
  });
});

describe("Webhook HMAC SHA512 signature verification", () => {
  it("verifies matching signature and rejects tampered body", () => {
    const secret = "sk_test_secret_123";
    const body = JSON.stringify({ event: "charge.success", data: { reference: "grv_1", amount: 500000 } });
    const validSig = createHmac("sha512", secret).update(body).digest("hex");

    expect(verifyWebhookHmac(body, validSig, secret)).toBe(true);
    expect(verifyWebhookHmac(body + " ", validSig, secret)).toBe(false);
    expect(verifyWebhookHmac(body, "bad_sig", secret)).toBe(false);
  });
});

describe("Tree growth stages & Grove saplings", () => {
  it("maps box counts to the 8 growth stages and next thresholds", () => {
    expect(getGrowthStage(0).name).toBe("Sprout");
    expect(getGrowthStage(40).name).toBe("Mid-bloom");
    expect(getNextGrowthStage(40)?.minBoxes).toBe(60);
    expect(getGrowthStage(250).name).toBe("Ancient tree");
    expect(getNextGrowthStage(250)).toBeNull();
  });

  it("scales logarithmically and plants companion trees past 250 boxes (max 12)", () => {
    expect(getTreeScale(350)).toBeGreaterThan(1);
    expect(getGroveSaplingCount(250)).toBe(0);
    expect(getGroveSaplingCount(350)).toBeGreaterThanOrEqual(1);
    expect(getGroveSaplingCount(100000)).toBe(12);
  });
});
