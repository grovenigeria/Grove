import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getAdminRecentAuthMaxAgeMs, getRecentAuthMaxAgeMs } from "@/lib/env";
import { checkRecentAuth } from "@/lib/recent-auth";
import { shouldCountReconciliationIssueAsSuspicious } from "@/lib/reconciliation";

describe("admin step-up auth & risk resolution", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("uses ADMIN_RECENT_AUTH_MINUTES (default 60) for admin while keeping 15m for owner bank changes", () => {
    delete process.env.ADMIN_RECENT_AUTH_MINUTES;
    delete process.env.RECENT_AUTH_MAX_AGE_MINUTES;

    expect(getAdminRecentAuthMaxAgeMs()).toBe(60 * 60 * 1000);
    expect(getRecentAuthMaxAgeMs()).toBe(15 * 60 * 1000);

    process.env.ADMIN_RECENT_AUTH_MINUTES = "45";
    expect(getAdminRecentAuthMaxAgeMs()).toBe(45 * 60 * 1000);
  });

  it("allows a 30-minute-old session for admin actions (60m window) but blocks at 65m", () => {
    delete process.env.ADMIN_RECENT_AUTH_MINUTES;
    const nowMs = Date.now();
    const thirtyMinsAgo = new Date(nowMs - 30 * 60 * 1000).toISOString();
    const sixtyFiveMinsAgo = new Date(nowMs - 65 * 60 * 1000).toISOString();

    const freshAdmin = checkRecentAuth({
      user: { last_sign_in_at: thirtyMinsAgo },
      maxAgeMs: getAdminRecentAuthMaxAgeMs(),
      nowMs,
    });
    expect(freshAdmin.ok).toBe(true);

    const staleAdmin = checkRecentAuth({
      user: { last_sign_in_at: sixtyFiveMinsAgo },
      maxAgeMs: getAdminRecentAuthMaxAgeMs(),
      nowMs,
    });
    expect(staleAdmin.ok).toBe(false);
    expect(staleAdmin.reason).toBe("expired");
  });

  it("never counts pending, abandoned, confirmed, or expired gifts as suspicious", () => {
    expect(
      shouldCountReconciliationIssueAsSuspicious({
        resolved: false,
        issue_type: "needs_review",
        gift_status: "pending",
      })
    ).toBe(false);
    expect(
      shouldCountReconciliationIssueAsSuspicious({
        resolved: false,
        issue_type: "needs_review",
        gift_status: "abandoned",
      })
    ).toBe(false);
    expect(
      shouldCountReconciliationIssueAsSuspicious({
        resolved: false,
        issue_type: "needs_review",
        gift_status: "confirmed",
      })
    ).toBe(false);
    expect(
      shouldCountReconciliationIssueAsSuspicious({
        resolved: false,
        issue_type: "needs_review",
        gift_status: "expired",
      })
    ).toBe(false);
    expect(
      shouldCountReconciliationIssueAsSuspicious({
        resolved: false,
        issue_type: "needs_review",
        gift_status: "failed",
      })
    ).toBe(true);
  });

  it("wires AdminStepUpDialog with single-submit guard and AdminShell with Realtime + 15s fallback", () => {
    const stepUpSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/AdminStepUpDialog.tsx"),
      "utf8"
    );
    expect(stepUpSrc).toContain("verifyingRef");
    expect(stepUpSrc).toContain('type: "email"');
    expect(stepUpSrc).toContain("That code has expired. Request a new one.");
    expect(stepUpSrc).toContain("That code isn't right.");

    const shellSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/AdminShell.tsx"),
      "utf8"
    );
    expect(shellSrc).toContain('table: "gifts"');
    expect(shellSrc).toContain('table: "payouts"');
    expect(shellSrc).toContain('table: "reconciliation_issues"');
    expect(shellSrc).toContain("15_000");
    expect(shellSrc).toContain("removeChannel");
  });
});
