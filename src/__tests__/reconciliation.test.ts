import { afterEach, describe, expect, it, vi } from "vitest";
import { getMinPayoutKobo, getMinPayoutNaira } from "@/lib/env";
import {
  isRealSuspiciousPaymentEvent,
  resolveReconciliationIssuesForGift,
  shouldCountReconciliationIssueAsSuspicious,
  upsertOpenReconciliationIssue,
} from "@/lib/reconciliation";

describe("payout minimum & reconciliation noise", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("defaults MIN_PAYOUT_NAIRA to 500 so ₦960 balance is eligible", () => {
    delete process.env.MIN_PAYOUT_NAIRA;
    expect(getMinPayoutNaira()).toBe(500);
    expect(getMinPayoutKobo()).toBe(50000);
    expect(96000 >= getMinPayoutKobo()).toBe(true);

    process.env.MIN_PAYOUT_NAIRA = "300";
    expect(getMinPayoutNaira()).toBe(300);
    expect(getMinPayoutKobo()).toBe(30000);
  });

  it("updates existing open reconciliation issue instead of inserting duplicates", async () => {
    const updateEq = vi.fn().mockResolvedValue({ data: null, error: null });
    const updateFn = vi.fn(() => ({ eq: updateEq }));
    const insertFn = vi.fn();

    const mockAdmin = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                limit: () => ({
                  maybeSingle: () =>
                    Promise.resolve({ data: { id: "issue-existing" }, error: null }),
                }),
              }),
            }),
          }),
        }),
        update: updateFn,
        insert: insertFn,
      }),
    } as never;

    const id = await upsertOpenReconciliationIssue(mockAdmin, {
      paymentRef: "grv_1",
      giftId: "gift-1",
      issueType: "needs_review",
      expectedKobo: 104000,
      actualKobo: 90000,
      detail: "Underpayment",
    });

    expect(id).toBe("issue-existing");
    expect(updateFn).toHaveBeenCalledTimes(1);
    expect(insertFn).not.toHaveBeenCalled();
  });

  it("auto-resolves open reconciliation rows when a gift becomes confirmed", async () => {
    const eqResolved = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqId = vi.fn(() => ({ eq: eqResolved }));
    const updateFn = vi.fn(() => ({ eq: eqId }));

    const mockAdmin = {
      from: () => ({
        update: updateFn,
      }),
    } as never;

    await resolveReconciliationIssuesForGift(mockAdmin, {
      giftId: "gift-1",
      paymentRef: "grv_1",
    });

    expect(updateFn).toHaveBeenCalledTimes(2);
    expect(updateFn).toHaveBeenCalledWith(
      expect.objectContaining({
        resolved: true,
        resolution: "auto_confirmed",
      })
    );
  });

  it("counts only real mismatches as suspicious payments, never pending/abandoned gifts", () => {
    expect(isRealSuspiciousPaymentEvent("velvpay_webhook_amount_mismatch")).toBe(true);
    expect(isRealSuspiciousPaymentEvent("velvpay_webhook_bad_signature")).toBe(true);
    expect(isRealSuspiciousPaymentEvent("gift_pending")).toBe(false);
    expect(isRealSuspiciousPaymentEvent("payment_abandoned")).toBe(false);

    expect(
      shouldCountReconciliationIssueAsSuspicious({ resolved: false, issue_type: "needs_review" })
    ).toBe(true);
    expect(
      shouldCountReconciliationIssueAsSuspicious({ resolved: true, issue_type: "needs_review" })
    ).toBe(false);
  });
});
