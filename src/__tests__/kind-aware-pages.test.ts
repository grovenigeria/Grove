import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import sharp from "sharp";
import {
  FUNDRAISER_STAGE_THRESHOLDS,
  getFundraiserDeadlineStatus,
  getFundraiserStage,
  resolveTreeGrowth,
} from "@/lib/growth";
import {
  buildShareCardModel,
  renderTreeShareCard,
  truncateShareText,
} from "@/lib/share-card";
import type { PublicTreePayload } from "@/lib/types";

const mockTreeSelect = vi.fn();
const mockGiftSelect = vi.fn();
const mockRpc = vi.fn(async () => ({ error: null }));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    rpc: mockRpc,
    from: (table: string) => {
      if (table === "trees") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: mockTreeSelect,
            }),
          }),
        };
      }
      if (table === "gifts") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: mockGiftSelect,
            }),
          }),
        };
      }
      return {
        select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }),
      };
    },
  })),
}));

vi.mock("@/lib/payments", () => ({
  getPaymentClient: vi.fn(() => ({
    id: "velvpay",
    verifyTransaction: vi.fn(async () => ({
      verified: true,
      status: "success",
      currency: "NGN",
      amountKobo: 104000,
    })),
  })),
}));

vi.mock("@/lib/reconciliation", () => ({
  resolveReconciliationIssuesForGift: vi.fn(async () => undefined),
}));

vi.mock("@/lib/logger", () => ({
  hashIp: vi.fn(() => "hashed-ip"),
  logAuditEvent: vi.fn(async () => undefined),
  logSecurityEvent: vi.fn(async () => undefined),
}));

vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    ...actual,
    isMockPaymentsEnabled: vi.fn(() => false),
  };
});

vi.mock("@/lib/csrf", () => ({
  verifySameOrigin: vi.fn(() => true),
}));

vi.mock("@/lib/turnstile", () => ({
  verifyTurnstileToken: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/lib/security-events", () => ({
  getClientIpInfo: vi.fn(() => ({
    ip: "203.0.113.9",
    rateLimitSubject: "test-ip-hash",
    isFallback: false,
  })),
  isIpBlocked: vi.fn(async () => false),
  logSecurityEvent: vi.fn(async () => undefined),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    resolveClientIp: vi.fn(() => ({
      ip: "203.0.113.9",
      rateLimitSubject: "test-ip-hash",
      isFallback: false,
    })),
    rateLimitSliding: vi.fn(async () => ({ allowed: true, retryAfterSec: 0 })),
    checkCardTestingStatus: vi.fn(async () => ({ blocked: false, reason: null })),
  };
});

import { POST as initGiftPost } from "@/app/api/gifts/init/route";
import { GET as verifyGiftGet } from "@/app/api/gifts/verify/route";
import { GET as statusGiftGet } from "@/app/api/gifts/status/route";
import { GET as shareGet } from "@/app/api/trees/[slug]/share/route";

function makePayload(
  overrides: Omit<Partial<PublicTreePayload>, "tree"> & {
    tree?: Partial<PublicTreePayload["tree"]>;
  } = {}
): PublicTreePayload {
  const baseTree: PublicTreePayload["tree"] = {
    id: "tree-1",
    owner_id: "owner-1",
    slug: "adaora",
    title: "Adaora's Grove",
    purpose: "thank",
    kind: "gift",
    description: "Thank you for supporting my work!",
    item_name: "Gift box",
    item_icon: "gift",
    box_price_kobo: 100000,
    quick_picks: [1, 3, 5, 10],
    allow_custom_amount: true,
    deadline_at: null,
    cta_label: null,
    thank_you_message: null,
    ask_contributor_name: "optional",
    show_public_wall: false,
    show_goal_progress: true,
    cover_image_url: null,
    avatar_url: null,
    theme: "calm",
    mode: "boxes",
    is_active: true,
    is_frozen: false,
    deleted_at: null,
    is_amounts_public: false,
    include_wishes_on_share: false,
    show_on_leaderboard: true,
    goal_amount_kobo: null,
    max_boxes_per_gift: 200,
    created_at: "2026-12-01T00:00:00.000Z",
    ...(overrides.tree ?? {}),
  };

  return {
    tree: baseTree,
    ownerDisplayName: overrides.ownerDisplayName ?? "Adaora",
    tiers: overrides.tiers ?? [],
    gifts: overrides.gifts ?? [],
    giftCount: overrides.giftCount ?? 0,
    totalBoxes: overrides.totalBoxes ?? 0,
    totalRaisedKobo: overrides.totalRaisedKobo ?? null,
    wallMessages: overrides.wallMessages ?? [],
    isOwner: overrides.isOwner ?? false,
  };
}

describe("Fundraiser growth by goal percentage", () => {
  it("maps percent thresholds [0, 5, 15, 30, 50, 70, 90, 100] to the 8 stages", () => {
    expect(FUNDRAISER_STAGE_THRESHOLDS).toEqual([0, 5, 15, 30, 50, 70, 90, 100]);
    expect(getFundraiserStage(0).stageNumber).toBe(1);
    expect(getFundraiserStage(4).stageNumber).toBe(1);
    expect(getFundraiserStage(5).stageNumber).toBe(2);
    expect(getFundraiserStage(15).stageNumber).toBe(3);
    expect(getFundraiserStage(30).stageNumber).toBe(4);
    expect(getFundraiserStage(50).stageNumber).toBe(5);
    expect(getFundraiserStage(70).stageNumber).toBe(6);
    expect(getFundraiserStage(90).stageNumber).toBe(7);
    expect(getFundraiserStage(100).stageNumber).toBe(8);
  });

  it("caps visual progress at 100% and marks goalReached when exceeded", () => {
    const res = resolveTreeGrowth({
      kind: "fundraiser",
      totalBoxes: 12,
      totalRaisedKobo: 2500000,
      goalAmountKobo: 1000000,
    });
    expect(res.isFundraiserGoalMode).toBe(true);
    expect(res.goalPercent).toBe(100);
    expect(res.goalReached).toBe(true);
    expect(res.stage.stageNumber).toBe(8);
    expect(res.nextStage).toBeNull();
  });

  it("falls back to count-based stages when fundraiser has no goal", () => {
    const res = resolveTreeGrowth({
      kind: "fundraiser",
      totalBoxes: 5,
      totalRaisedKobo: 500000,
      goalAmountKobo: null,
    });
    expect(res.isFundraiserGoalMode).toBe(false);
    expect(res.stage.stageNumber).toBe(3);
    expect(res.nextStage?.stageNumber).toBe(4);
  });

  it("computes deadline status accurately", () => {
    const now = Date.parse("2026-12-10T12:00:00.000Z");
    expect(getFundraiserDeadlineStatus(null, now)).toEqual({
      hasDeadline: false,
      isEnded: false,
      daysLeft: 0,
      label: null,
    });
    expect(getFundraiserDeadlineStatus("2026-12-13T12:00:00.000Z", now)).toEqual({
      hasDeadline: true,
      isEnded: false,
      daysLeft: 3,
      label: "3 days left",
    });
    expect(getFundraiserDeadlineStatus("2026-12-09T12:00:00.000Z", now)).toEqual({
      hasDeadline: true,
      isEnded: true,
      daysLeft: 0,
      label: "Ended",
    });
  });
});

describe("Fundraiser deadline blocking server-side", () => {
  it("blocks new contributions in /api/gifts/init after deadline_at", async () => {
    mockTreeSelect.mockResolvedValueOnce({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        slug: "expired-fundraiser",
        title: "Expired Fundraiser",
        kind: "fundraiser",
        deadline_at: "2025-01-01T00:00:00.000Z",
        is_active: true,
        is_frozen: false,
        deleted_at: null,
        mode: "boxes",
        box_price_kobo: 100000,
        max_boxes_per_gift: 200,
        allow_custom_amount: true,
        ask_contributor_name: "optional",
      },
    });

    const req = new NextRequest("http://localhost:3000/api/gifts/init", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        treeId: "11111111-1111-4111-8111-111111111111",
        quantity: 1,
        giverName: "Tunde",
      }),
    });

    const res = await initGiftPost(req);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("This fundraiser has ended.");
  });

  it("still credits and reports pre-deadline gifts in /api/gifts/verify and /api/gifts/status", async () => {
    mockGiftSelect.mockResolvedValueOnce({
      data: {
        id: "gift-pre-deadline",
        tree_id: "11111111-1111-4111-8111-111111111111",
        status: "pending",
        amount_kobo: 100000,
        charge_kobo: 104000,
        ip_hash: "ip-hash",
      },
    });

    const verifyRes = await verifyGiftGet(
      new NextRequest("http://localhost:3000/api/gifts/verify?ref=grv_pre_deadline")
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = await verifyRes.json();
    expect(verifyBody).toEqual({ verified: true, status: "confirmed" });
    expect(mockRpc).toHaveBeenCalledWith("confirm_gift_and_assign_slot", {
      p_currency: "NGN",
      p_paid_amount_kobo: 104000,
      p_payment_ref: "grv_pre_deadline",
    });

    mockGiftSelect.mockResolvedValueOnce({
      data: {
        status: "confirmed",
        va_expires_at: "2025-01-01T00:00:00.000Z",
      },
    });
    const statusRes = await statusGiftGet(
      new NextRequest("http://localhost:3000/api/gifts/status?ref=grv_pre_deadline")
    );
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ status: "confirmed" });
  });
});

describe("Kind-aware share snapshots & privacy", () => {
  it("hides amounts unless is_amounts_public is enabled", () => {
    const privateFundraiser = makePayload({
      totalRaisedKobo: 500000,
      tree: {
        kind: "fundraiser",
        goal_amount_kobo: 1000000,
        is_amounts_public: false,
      },
    });
    const privModel = buildShareCardModel(privateFundraiser);
    expect(privModel.goalPercent).toBe(50);
    expect(privModel.raisedLabel).toBeNull();
    expect(privModel.goalLabel).toBeNull();
    expect(privModel.unitPriceLabel).toBeNull();

    const publicFundraiser = makePayload({
      totalRaisedKobo: 500000,
      tree: {
        kind: "fundraiser",
        goal_amount_kobo: 1000000,
        is_amounts_public: true,
      },
    });
    const pubModel = buildShareCardModel(publicFundraiser);
    expect(pubModel.raisedLabel).toContain("raised");
    expect(pubModel.goalLabel).toContain("Goal");
    expect(pubModel.unitPriceLabel).not.toBeNull();
  });

  it("truncates long titles and names with ellipsis", () => {
    const longName = "VeryLongCreatorNameThatShouldDefinitelyBeTruncatedForShareCards";
    expect(truncateShareText(longName, 20).endsWith("…")).toBe(true);
    expect(truncateShareText(longName, 20).length).toBeLessThanOrEqual(20);

    const payload = makePayload({
      ownerDisplayName: longName,
      tree: {
        kind: "support",
        title: "AnExtremelyLongSupportPageTitleThatMustTruncateCleanlyWithoutOverflowing",
      },
    });
    const model = buildShareCardModel(payload);
    expect(model.ownerName.endsWith("…")).toBe(true);
    expect(model.title.endsWith("…")).toBe(true);
    expect(model.headline).toMatch(/^Support /);
  });

  it("shows Ended or Goal reached instead of CTA for completed/expired fundraisers", () => {
    const ended = buildShareCardModel(
      makePayload({
        totalRaisedKobo: 300000,
        tree: {
          kind: "fundraiser",
          goal_amount_kobo: 1000000,
          deadline_at: "2025-01-01T00:00:00.000Z",
        },
      })
    );
    expect(ended.isEnded).toBe(true);
    expect(ended.ctaText).toBe("Ended");
    expect(ended.deadlineLabel).toBe("Ended");

    const reached = buildShareCardModel(
      makePayload({
        totalRaisedKobo: 1200000,
        tree: {
          kind: "fundraiser",
          goal_amount_kobo: 1000000,
          deadline_at: "2028-01-01T00:00:00.000Z",
        },
      })
    );
    expect(reached.goalReached).toBe(true);
    expect(reached.ctaText).toBe("Goal reached");
  });

  it("renders ImageResponse for gift, support, and fundraiser across og, square, and story", async () => {
    const payloads: PublicTreePayload[] = [
      makePayload({ totalBoxes: 4, tree: { kind: "gift", item_name: "Gift box" } }),
      makePayload({ totalBoxes: 8, tree: { kind: "support", item_name: "Coffee", is_amounts_public: true } }),
      makePayload({
        totalBoxes: 10,
        totalRaisedKobo: 500000,
        tree: {
          kind: "fundraiser",
          goal_amount_kobo: 1000000,
          deadline_at: "2028-01-01T00:00:00.000Z",
        },
      }),
    ];

    for (const p of payloads) {
      for (const format of ["og", "square", "story"] as const) {
        const res = await renderTreeShareCard({
          payload: p,
          format,
          topGifterHandle: null,
        });
        expect(res.headers.get("content-type")).toContain("image/png");
      }
    }
  }, 30_000);

  it("allows only ?w=360, ?w=720 or full size on /api/trees/[slug]/share while keeping cache headers", async () => {
    const req360 = new NextRequest("http://localhost:3000/api/trees/demo/share?format=og&w=360");
    const res360 = await shareGet(req360, { params: Promise.resolve({ slug: "demo" }) });
    expect(res360.status).toBe(200);
    expect(res360.headers.get("cache-control")).toContain("max-age=300");
    expect(res360.headers.get("etag")).toBeTruthy();
    const meta360 = await sharp(Buffer.from(await res360.arrayBuffer())).metadata();
    expect(meta360.width).toBe(360);

    const req720 = new NextRequest("http://localhost:3000/api/trees/demo/share?format=og&w=720");
    const res720 = await shareGet(req720, { params: Promise.resolve({ slug: "demo" }) });
    const meta720 = await sharp(Buffer.from(await res720.arrayBuffer())).metadata();
    expect(meta720.width).toBe(720);

    const reqInvalid = new NextRequest("http://localhost:3000/api/trees/demo/share?format=og&w=999");
    const resInvalid = await shareGet(reqInvalid, { params: Promise.resolve({ slug: "demo" }) });
    const metaInvalid = await sharp(Buffer.from(await resInvalid.arrayBuffer())).metadata();
    expect(metaInvalid.width).toBe(1200);
  }, 30_000);
});
