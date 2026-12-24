import { createHmac } from "crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// --- Mocks ---
const mockRpc = vi.fn();
const mockLogStructured = vi.fn();
const mockLogSecurityEvent = vi.fn();
const mockLogAuditEvent = vi.fn();
const mockRecordPaymentFailure = vi.fn();
const mockSendGiftReceivedEmail = vi.fn();

type GiftRow = {
  id: string;
  tree_id: string;
  status: string;
  amount_kobo: number;
  charge_kobo: number;
  currency: string;
  ip_hash: string | null;
  giver_name?: string;
  message?: string | null;
  quantity?: number;
  show_on_leaderboard?: boolean;
  leaderboard_name?: string | null;
};

let dbGifts: Record<string, GiftRow> = {};

const mockAdminClient = {
  rpc: mockRpc,
  from: vi.fn((table: string) => {
    if (table === "webhook_logs") {
      return {
        insert: () => ({
          select: () => ({
            maybeSingle: () => Promise.resolve({ data: { id: "wlog-1" }, error: null }),
          }),
        }),
        update: () => ({
          eq: () => Promise.resolve({ data: null, error: null }),
        }),
      };
    }
    if (table === "gifts") {
      return {
        select: () => ({
          eq: (_col: string, val: string) => ({
            maybeSingle: () => Promise.resolve({ data: dbGifts[val] ?? null, error: null }),
          }),
        }),
        update: (patch: Partial<GiftRow>) => ({
          eq: (_col: string, idVal: string) => {
            const found = Object.values(dbGifts).find((g) => g.id === idVal);
            if (found) Object.assign(found, patch);
            return {
              eq: () => Promise.resolve({ data: null, error: null }),
            };
          },
        }),
      };
    }
    if (table === "reconciliation_issues") {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                limit: () => ({
                  maybeSingle: () => Promise.resolve({ data: null, error: null }),
                }),
              }),
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => Promise.resolve({ data: null, error: null }),
          }),
        }),
        insert: () => ({
          select: () => ({
            maybeSingle: () => Promise.resolve({ data: { id: "ri-1" }, error: null }),
          }),
        }),
      };
    }
    if (table === "trees") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { title: "Test Tree", slug: "test-tree", owner_id: "owner-1" },
                error: null,
              }),
          }),
        }),
      };
    }
    if (table === "users") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { email: "owner@example.com" },
                error: null,
              }),
          }),
        }),
      };
    }
    return {
      select: () => ({
        eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }),
      }),
    };
  }),
};

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => mockAdminClient),
}));

vi.mock("@/lib/logger", () => ({
  hashIp: (ip: string) => `hash_${ip}`,
  logStructured: (...args: unknown[]) => mockLogStructured(...args),
  logSecurityEvent: (...args: unknown[]) => mockLogSecurityEvent(...args),
  logAuditEvent: (...args: unknown[]) => mockLogAuditEvent(...args),
}));

vi.mock("@/lib/rate-limit", () => ({
  recordPaymentFailure: (...args: unknown[]) => mockRecordPaymentFailure(...args),
}));

vi.mock("@/lib/email", () => ({
  sendGiftReceivedEmail: (...args: unknown[]) => mockSendGiftReceivedEmail(...args),
}));

import {
  generateVelvPayApiKey,
  velvpayProvider,
} from "@/lib/payments/velvpay";
import { POST as velvpayWebhookPost } from "@/app/api/webhooks/velvpay/route";
import { getPaymentProcessorDisplayName } from "@/lib/env";

function signVelvBody(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

describe("VelvPay integration & webhook security", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PAYMENT_PROVIDER = "velvpay";
    process.env.MOCK_PAYMENTS = "false";
    process.env.VELVPAY_PUBLIC_KEY = "PK_TEST_1234567890";
    process.env.VELVPAY_SECRET_KEY = "SK_TEST_1234567890";
    process.env.VELVPAY_WEBHOOK_SECRET = "whsec_test_velv_12345";
    process.env.VELVPAY_BASE_URL = "https://api.velvpay.com/api/v1/service";

    dbGifts = {
      "grv_ref_1": {
        id: "gift-1",
        tree_id: "tree-1",
        status: "pending",
        amount_kobo: 500_000,
        charge_kobo: 520_000,
        currency: "NGN",
        ip_hash: "ip_1",
        giver_name: "Tunde",
        quantity: 5,
        show_on_leaderboard: true,
        leaderboard_name: "Tunde O.",
      },
      "grv_ref_confirmed": {
        id: "gift-2",
        tree_id: "tree-1",
        status: "confirmed",
        amount_kobo: 500_000,
        charge_kobo: 520_000,
        currency: "NGN",
        ip_hash: "ip_2",
      },
    };

    mockRpc.mockResolvedValue({
      data: [{ tree_id: "tree-1", slot_index: 0 }],
      error: null,
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  it("shows bank transfer via VelvPay processor display name when PAYMENT_PROVIDER=velvpay", () => {
    expect(getPaymentProcessorDisplayName()).toBe("bank transfer via VelvPay");
  });

  it("generates OpenSSL Salted__ AES-256-CBC api-key token and initializes checkout", async () => {
    const token = generateVelvPayApiKey({
      secretKey: "SK_TEST_1234567890",
      publicKey: "PK_TEST_1234567890",
      referenceId: "grv_ref_1",
    });
    expect(Buffer.from(token, "base64").subarray(0, 8).toString("utf8")).toBe("Salted__");

    const fetchSpy = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: "success",
          link: "https://velvpay.com/pay/b-xyz",
          amount: 520000,
        }),
        { status: 200 }
      )
    );
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await velvpayProvider.initializeCheckout({
      email: "tunde@example.com",
      amountKobo: 520_000,
      currency: "NGN",
      reference: "grv_ref_1",
      callbackUrl: "https://www.grove.ng/mrsadeyemi?paid=1&ref=grv_ref_1",
      metadata: { tree_slug: "mrsadeyemi", giver_name: "Tunde" },
    });

    expect(result).toEqual({
      authorizationUrl: "https://velvpay.com/pay/b-xyz",
      reference: "grv_ref_1",
    });

    const sentBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(sentBody.contactInfo).toBeUndefined();
    expect(sentBody.email).toBeUndefined();
  });

  it("includes contactInfo only when VELVPAY_MERCHANT_PAYER_INFO=true and maps provider errors to a friendly message", async () => {
    process.env.VELVPAY_MERCHANT_PAYER_INFO = "true";
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "success",
            link: "https://velvpay.com/pay/b-optin",
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "error",
            reason: "Merchant-supplied payer information is not enabled",
          }),
          { status: 403 }
        )
      );
    global.fetch = fetchSpy as unknown as typeof fetch;

    await velvpayProvider.initializeCheckout({
      email: "tunde@example.com",
      amountKobo: 520_000,
      currency: "NGN",
      reference: "grv_ref_optin",
      callbackUrl: "https://www.grove.ng/mrsadeyemi?paid=1&ref=grv_ref_optin",
      metadata: { tree_slug: "mrsadeyemi", giver_name: "Tunde" },
    });

    const optInBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(optInBody.contactInfo).toEqual({
      name: "Tunde",
      emailAddress: "tunde@example.com",
    });

    await expect(
      velvpayProvider.initializeCheckout({
        email: "tunde@example.com",
        amountKobo: 520_000,
        currency: "NGN",
        reference: "grv_ref_err",
        callbackUrl: "https://www.grove.ng/mrsadeyemi?paid=1&ref=grv_ref_err",
        metadata: { tree_slug: "mrsadeyemi", giver_name: "Tunde" },
      })
    ).rejects.toThrow("We couldn't start your payment. Please try again in a moment.");

    expect(mockLogStructured).toHaveBeenCalledWith(
      "error",
      "velvpay_initiate_failed",
      expect.objectContaining({
        status: 403,
        message: "Merchant-supplied payer information is not enabled",
        reference: "grv_ref_err",
      })
    );
  });

  it("confirms a valid signed VelvPay webhook after re-verifying with VelvPay API", async () => {
    global.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: "success",
          data: {
            referenceId: "grv_ref_1",
            status: "confirmed",
            amount: 520_000,
            currency: "ngn",
          },
        }),
        { status: 200 }
      )
    ) as typeof fetch;

    const body = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now(),
      data: {
        referenceId: "grv_ref_1",
        status: "confirmed",
        amount: 520_000,
        currency: "ngn",
      },
    });
    const sig = signVelvBody(body, process.env.VELVPAY_WEBHOOK_SECRET!);

    const res = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": sig },
        body,
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.confirmed).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith("confirm_gift_and_assign_slot", {
      p_payment_ref: "grv_ref_1",
      p_paid_amount_kobo: 520_000,
      p_currency: "NGN",
    });
  });

  it("handles failed and abandoned webhooks without assigning a slot", async () => {
    for (const status of ["failed", "abandoned"] as const) {
      vi.clearAllMocks();
      dbGifts["grv_ref_1"].status = "pending";
      const body = JSON.stringify({
        event: `charge.${status}`,
        timestamp: Date.now(),
        data: { referenceId: "grv_ref_1", status, amount: 520_000, currency: "ngn" },
      });
      const sig = signVelvBody(body, process.env.VELVPAY_WEBHOOK_SECRET!);

      const res = await velvpayWebhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
          method: "POST",
          headers: { "x-velvpay-signature": sig },
          body,
        })
      );

      expect(res.status).toBe(200);
      expect(mockRpc).not.toHaveBeenCalled();
      expect(dbGifts["grv_ref_1"].status).toBe("failed");
      expect(mockRecordPaymentFailure).toHaveBeenCalledTimes(1);
    }
  });

  it("rejects amount mismatch and currency mismatch", async () => {
    const badAmountBody = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now(),
      data: { referenceId: "grv_ref_1", status: "confirmed", amount: 100_000, currency: "ngn" },
    });
    const res1 = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: {
          "x-velvpay-signature": signVelvBody(
            badAmountBody,
            process.env.VELVPAY_WEBHOOK_SECRET!
          ),
        },
        body: badAmountBody,
      })
    );
    expect(res1.status).toBe(200);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockLogSecurityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "velvpay_webhook_amount_mismatch" })
    );

    const badCurrencyBody = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now(),
      data: { referenceId: "grv_ref_1", status: "confirmed", amount: 520_000, currency: "usd" },
    });
    const res2 = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: {
          "x-velvpay-signature": signVelvBody(
            badCurrencyBody,
            process.env.VELVPAY_WEBHOOK_SECRET!
          ),
        },
        body: badCurrencyBody,
      })
    );
    expect(res2.status).toBe(200);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockLogSecurityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "velvpay_webhook_currency_mismatch" })
    );
  });

  it("is idempotent on duplicate webhooks", async () => {
    const body = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now(),
      data: {
        referenceId: "grv_ref_confirmed",
        status: "confirmed",
        amount: 520_000,
        currency: "ngn",
      },
    });
    const res = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: {
          "x-velvpay-signature": signVelvBody(
            body,
            process.env.VELVPAY_WEBHOOK_SECRET!
          ),
        },
        body,
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.duplicate).toBe(true);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects missing signature, invalid signature, and replayed events with 401", async () => {
    const body = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now(),
      data: { referenceId: "grv_ref_1", status: "confirmed", amount: 520_000, currency: "ngn" },
    });

    const missingRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        body,
      })
    );
    expect(missingRes.status).toBe(401);

    const invalidRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": "0000deadbeef" },
        body,
      })
    );
    expect(invalidRes.status).toBe(401);

    const staleBody = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now() - 30 * 60 * 1000,
      data: { referenceId: "grv_ref_1", status: "confirmed", amount: 520_000, currency: "ngn" },
    });
    const replayRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: {
          "x-velvpay-signature": signVelvBody(
            staleBody,
            process.env.VELVPAY_WEBHOOK_SECRET!
          ),
        },
        body: staleBody,
      })
    );
    expect(replayRes.status).toBe(401);
  });

  it("ignores unknown references cleanly", async () => {
    const body = JSON.stringify({
      event: "charge.success",
      timestamp: Date.now(),
      data: {
        referenceId: "unknown_ref_999",
        status: "confirmed",
        amount: 520_000,
        currency: "ngn",
      },
    });
    const res = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: {
          "x-velvpay-signature": signVelvBody(
            body,
            process.env.VELVPAY_WEBHOOK_SECRET!
          ),
        },
        body,
      })
    );
    expect(res.status).toBe(200);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("confirms opted-in VelvPay gift into leaderboard while excluding non-opted-in gifts", async () => {
    // Confirm an opted-in VelvPay gift via confirm_gift_and_assign_slot
    const confirmedGifts: GiftRow[] = [];
    mockRpc.mockImplementation(async (_fn: string, args: { p_payment_ref: string }) => {
      const g = dbGifts[args.p_payment_ref];
      if (g) {
        g.status = "confirmed";
        confirmedGifts.push(g);
      }
      return { data: [{ tree_id: "tree-1", slot_index: confirmedGifts.length - 1 }], error: null };
    });

    // Second gift without leaderboard opt-in
    dbGifts["grv_ref_no_lb"] = {
      id: "gift-no-lb",
      tree_id: "tree-1",
      status: "pending",
      amount_kobo: 300_000,
      charge_kobo: 312_000,
      currency: "NGN",
      ip_hash: "ip_3",
      giver_name: "Private Giver",
      quantity: 3,
      show_on_leaderboard: false,
      leaderboard_name: null,
    };

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "success",
            data: { referenceId: "grv_ref_1", status: "confirmed", amount: 520_000, currency: "ngn" },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "success",
            data: { referenceId: "grv_ref_no_lb", status: "confirmed", amount: 312_000, currency: "ngn" },
          }),
          { status: 200 }
        )
      ) as typeof fetch;

    for (const [ref, amt] of [
      ["grv_ref_1", 520_000],
      ["grv_ref_no_lb", 312_000],
    ] as const) {
      const body = JSON.stringify({
        event: "charge.success",
        timestamp: Date.now(),
        data: { referenceId: ref, status: "confirmed", amount: amt, currency: "ngn" },
      });
      await velvpayWebhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
          method: "POST",
          headers: {
            "x-velvpay-signature": signVelvBody(
              body,
              process.env.VELVPAY_WEBHOOK_SECRET!
            ),
          },
          body,
        })
      );
    }

    // Mirror SQL get_tree_top_gifters filter on confirmed gifts
    const leaderboardRows = confirmedGifts
      .filter((g) => g.status === "confirmed" && g.show_on_leaderboard)
      .map((g, idx) => ({
        rank: idx + 1,
        displayName: g.leaderboard_name || g.giver_name,
        boxes: g.quantity ?? 1,
      }));

    expect(leaderboardRows).toEqual([
      { rank: 1, displayName: "Tunde O.", boxes: 5 },
    ]);
    expect(JSON.stringify(leaderboardRows)).not.toContain("Private Giver");
  });
});
