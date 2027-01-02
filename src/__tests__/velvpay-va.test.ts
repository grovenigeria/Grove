import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockRpc = vi.fn();
const mockNeedsReviewInserts: Array<Record<string, unknown>> = [];

type VaGiftRow = {
  id: string;
  tree_id: string;
  payment_ref: string;
  velv_reference?: string | null;
  velv_transaction_id?: string | null;
  status: string;
  amount_kobo: number;
  charge_kobo: number;
  currency: string;
  ip_hash: string | null;
  va_expires_at?: string | null;
  created_at?: string;
};

let giftsByRef: Record<string, VaGiftRow> = {};

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    rpc: mockRpc,
    from: (table: string) => {
      if (table === "webhook_logs") {
        return {
          insert: () => ({
            select: () => ({
              maybeSingle: () => Promise.resolve({ data: { id: "wl-1" }, error: null }),
            }),
          }),
          update: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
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
          insert: (row: Record<string, unknown>) => {
            mockNeedsReviewInserts.push(row);
            return {
              select: () => ({
                maybeSingle: () => Promise.resolve({ data: { id: "ri-1" }, error: null }),
              }),
            };
          },
        };
      }
      if (table === "gifts") {
        return {
          select: () => ({
            eq: (col: string, val: string) => ({
              maybeSingle: () => {
                const found =
                  Object.values(giftsByRef).find((g) =>
                    col === "velv_reference"
                      ? g.velv_reference === val
                      : col === "velv_transaction_id"
                        ? g.velv_transaction_id === val
                        : g.payment_ref === val
                  ) ?? null;
                return Promise.resolve({ data: found, error: null });
              },
            }),
          }),
          update: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }) }),
        };
      }
      return {
        select: () => ({
          eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }),
        }),
      };
    },
  })),
}));

vi.mock("@/lib/logger", () => ({
  hashIp: (v: string) => `h_${v}`,
  logStructured: vi.fn(),
  logSecurityEvent: vi.fn(),
  logAuditEvent: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendGiftReceivedEmail: vi.fn(),
}));

import { createVelvPayVirtualAccount } from "@/lib/payments/velvpay";
import { GET as giftStatusGet } from "@/app/api/gifts/status/route";
import { POST as velvpayWebhookPost } from "@/app/api/webhooks/velvpay/route";
import { logStructured } from "@/lib/logger";

describe("VelvPay dynamic virtual account flow", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    mockNeedsReviewInserts.length = 0;
    giftsByRef = {};
    process.env.PAYMENT_PROVIDER = "velvpay";
    process.env.MOCK_PAYMENTS = "false";
    process.env.VELVPAY_PUBLIC_KEY = "PK_TEST_1234567890";
    process.env.VELVPAY_SECRET_KEY = "SK_TEST_1234567890";
    process.env.VELVPAY_WEBHOOK_SECRET = "whsec_test_va_secret";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("creates a virtual account on success and rejects amount mismatch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: "success",
          msg: "ok",
          data: {
            status: "00",
            message: "Account created",
            accountNumber: "9012345678",
            reference: "velv_ref_1",
            amount: 100000,
            transactionId: "tx_123",
            bank: "Providus Bank",
            validityTime: 30,
          },
        }),
      })
    );

    const va = await createVelvPayVirtualAccount({
      amountKobo: 100000,
      email: "hello@mail.grove.ng",
      reference: "va_ref_1",
      validityTime: 30,
    });
    expect(va.accountNumber).toBe("9012345678");
    expect(va.bank).toBe("Providus Bank");
    expect(va.transactionId).toBe("tx_123");

    // Amount mismatch -> friendly error
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: "success",
          data: {
            status: "00",
            accountNumber: "9012345678",
            reference: "velv_ref_2",
            amount: 50000,
            transactionId: "tx_124",
            bank: "Providus Bank",
          },
        }),
      })
    );

    await expect(
      createVelvPayVirtualAccount({
        amountKobo: 100000,
        email: "hello@mail.grove.ng",
        reference: "va_ref_2",
      })
    ).rejects.toThrow("We couldn't start your payment. Please try again in a moment.");
  });

  it("status endpoint returns only status and detects expired virtual accounts", async () => {
    giftsByRef["grv_1"] = {
      id: "g1",
      tree_id: "t1",
      payment_ref: "grv_1",
      status: "pending",
      amount_kobo: 100000,
      charge_kobo: 100000,
      currency: "NGN",
      ip_hash: null,
      va_expires_at: new Date(Date.now() - 60_000).toISOString(),
    };

    const res = await giftStatusGet(
      new NextRequest("http://localhost:3000/api/gifts/status?ref=grv_1")
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Object.keys(json)).toEqual(["status"]);
    expect(json.status).toBe("expired");
  });

  it("handles webhook exact, underpayment, overpayment, duplicate, and unknown refs", async () => {
    giftsByRef["grv_exact"] = {
      id: "g_exact",
      tree_id: "t1",
      payment_ref: "grv_exact",
      velv_reference: "velv_exact",
      velv_transaction_id: "tx_exact",
      status: "pending",
      amount_kobo: 100000,
      charge_kobo: 100000,
      currency: "NGN",
      ip_hash: null,
    };

    // Mock VelvPay verify endpoint
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          status: "success",
          data: { status: "success", amount: 100000, currency: "NGN" },
        }),
      })
    );

    const sign = (body: string) =>
      createHmac("sha256", "whsec_test_va_secret").update(body).digest("hex");

    // 1. Underpayment -> Needs review, no confirm
    const underBody = JSON.stringify({
      event: "charge.success",
      data: { reference: "velv_exact", transactionId: "tx_exact", status: "00", amount: 90000, currency: "NGN" },
    });
    const underRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": sign(underBody) },
        body: underBody,
      })
    );
    expect((await underRes.json()).needsReview).toBe(true);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockNeedsReviewInserts).toHaveLength(1);

    // 2. Overpayment -> Needs review, no confirm
    const overBody = JSON.stringify({
      event: "charge.success",
      data: { reference: "velv_exact", transactionId: "tx_exact", status: "00", amount: 120000, currency: "NGN" },
    });
    const overRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": sign(overBody) },
        body: overBody,
      })
    );
    expect((await overRes.json()).needsReview).toBe(true);
    expect(mockRpc).not.toHaveBeenCalled();

    // 3. Unknown ref -> Needs review, no confirm
    const unknownBody = JSON.stringify({
      event: "charge.success",
      data: { reference: "velv_unknown", transactionId: "tx_unknown", status: "00", amount: 100000, currency: "NGN" },
    });
    await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": sign(unknownBody) },
        body: unknownBody,
      })
    );
    expect(mockNeedsReviewInserts.length).toBeGreaterThanOrEqual(3);

    // 4. Exact match via Velv reference -> confirmed
    mockRpc.mockResolvedValueOnce({
      data: [{ id: "g_exact", tree_id: "t1", status: "confirmed" }],
      error: null,
    });
    const exactBody = JSON.stringify({
      event: "charge.success",
      data: { reference: "velv_exact", transactionId: "tx_exact", status: "00", amount: 100000, currency: "NGN" },
    });
    const exactRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": sign(exactBody) },
        body: exactBody,
      })
    );
    expect((await exactRes.json()).confirmed).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith("confirm_gift_and_assign_slot", {
      p_payment_ref: "grv_exact",
      p_paid_amount_kobo: 100000,
      p_currency: "NGN",
    });

    // 5. Duplicate webhook -> no-op
    giftsByRef["grv_exact"].status = "confirmed";
    const dupRes = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: { "x-velvpay-signature": sign(exactBody) },
        body: exactBody,
      })
    );
    expect((await dupRes.json()).duplicate).toBe(true);
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it("logs and returns 401 when webhook bearer token is wrong", async () => {
    const res = await velvpayWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
        method: "POST",
        headers: {
          authorization: "Bearer wrong_secret",
        },
        body: JSON.stringify({ event: "charge.success", data: { reference: "grv_1" } }),
      })
    );
    expect(res.status).toBe(401);
    expect(logStructured).toHaveBeenCalledWith(
      "warn",
      "velvpay.webhook.auth_failed",
      expect.objectContaining({ hasBearer: true })
    );
  });

  it("confirms pending gift via poll-verify after 20s and manual ?check=1 using velv_transaction_id without double-crediting", async () => {
    giftsByRef["grv_poll_1"] = {
      id: "g_poll_1",
      tree_id: "t1",
      payment_ref: "grv_poll_1",
      velv_reference: "velv_poll_1",
      velv_transaction_id: "tx_poll_999",
      status: "pending",
      amount_kobo: 100000,
      charge_kobo: 104000,
      currency: "NGN",
      ip_hash: "h_1",
      va_expires_at: new Date(Date.now() + 600_000).toISOString(),
      created_at: new Date(Date.now() - 30_000).toISOString(),
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "success",
        data: { status: "00", amount: 104000, currency: "NGN" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    mockRpc.mockResolvedValue({ data: [{ id: "g_poll_1" }], error: null });

    const pollRes = await giftStatusGet(
      new NextRequest("http://localhost:3000/api/gifts/status?ref=grv_poll_1", {
        headers: { "x-forwarded-for": "198.51.100.10" },
      })
    );
    expect(pollRes.status).toBe(200);
    const pollBody = await pollRes.json();
    expect(pollBody.status).toBe("confirmed");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("transaction_id=tx_poll_999"),
      expect.any(Object)
    );
    expect(mockRpc).toHaveBeenCalledTimes(1);

    // Repeated ?check=1 after confirmation does not double-credit
    giftsByRef["grv_poll_1"].status = "confirmed";
    const repeatRes = await giftStatusGet(
      new NextRequest("http://localhost:3000/api/gifts/status?ref=grv_poll_1&check=1", {
        headers: { "x-forwarded-for": "198.51.100.10" },
      })
    );
    expect((await repeatRes.json()).status).toBe("confirmed");
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it("handles ?check=1 manual verify rate-limit and does not auto-confirm underpayments", async () => {
    giftsByRef["grv_under_manual"] = {
      id: "g_under_manual",
      tree_id: "t1",
      payment_ref: "grv_under_manual",
      velv_reference: "velv_under_manual",
      velv_transaction_id: "tx_under_888",
      status: "pending",
      amount_kobo: 100000,
      charge_kobo: 104000,
      currency: "NGN",
      ip_hash: "h_1",
      va_expires_at: new Date(Date.now() + 600_000).toISOString(),
      created_at: new Date(Date.now() - 5_000).toISOString(),
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "success",
        data: { status: "00", amount: 50000, currency: "NGN" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const checkRes = await giftStatusGet(
      new NextRequest("http://localhost:3000/api/gifts/status?ref=grv_under_manual&check=1", {
        headers: { "x-forwarded-for": "198.51.100.11" },
      })
    );
    expect(checkRes.status).toBe(200);
    expect((await checkRes.json()).status).toBe("underpaid");
    expect(mockRpc).not.toHaveBeenCalled();

    // Second immediate click within 10s is rate-limited
    const secondRes = await giftStatusGet(
      new NextRequest("http://localhost:3000/api/gifts/status?ref=grv_under_manual&check=1", {
        headers: { "x-forwarded-for": "198.51.100.11" },
      })
    );
    const secondBody = await secondRes.json();
    expect(secondBody.status).toBe("pending");
    expect(secondBody.rateLimited).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
