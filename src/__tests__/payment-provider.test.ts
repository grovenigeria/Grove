import { describe, expect, it, afterEach } from "vitest";
import {
  getPaymentProcessorDisplayName,
  getPaymentProvider,
} from "@/lib/env";
import { getPaymentClient, velvpayProvider } from "@/lib/payments";
import { POST as velvpayWebhookPost } from "@/app/api/webhooks/velvpay/route";
import { getPaymentBadgeContent } from "@/components/PaymentBadge";
import { NextRequest } from "next/server";

describe("Payment provider selection & VelvPay skeleton", () => {
  const originalProvider = process.env.PAYMENT_PROVIDER;
  const originalMock = process.env.MOCK_PAYMENTS;

  afterEach(() => {
    if (originalProvider === undefined) {
      delete process.env.PAYMENT_PROVIDER;
    } else {
      process.env.PAYMENT_PROVIDER = originalProvider;
    }
    if (originalMock === undefined) {
      delete process.env.MOCK_PAYMENTS;
    } else {
      process.env.MOCK_PAYMENTS = originalMock;
    }
  });

  it("defaults to mock when MOCK_PAYMENTS=true and PAYMENT_PROVIDER is unset", () => {
    delete process.env.PAYMENT_PROVIDER;
    process.env.MOCK_PAYMENTS = "true";
    expect(getPaymentProvider()).toBe("mock");
    expect(getPaymentProcessorDisplayName()).toBe("our payment processor");
  });

  it("validates PAYMENT_PROVIDER=paystack | velvpay | mock and rejects unknown values", () => {
    process.env.PAYMENT_PROVIDER = "paystack";
    expect(getPaymentProvider()).toBe("paystack");
    expect(getPaymentProcessorDisplayName()).toBe("Paystack");

    process.env.PAYMENT_PROVIDER = "velvpay";
    expect(getPaymentProvider()).toBe("velvpay");
    // Must not show "Velv Pay" prematurely
    expect(getPaymentProcessorDisplayName()).toBe("our payment processor");

    process.env.PAYMENT_PROVIDER = "stripe";
    expect(() => getPaymentProvider()).toThrow(/Invalid PAYMENT_PROVIDER/);
  });

  it("throws 'VelvPay not configured' from all VelvPay skeleton methods", async () => {
    process.env.PAYMENT_PROVIDER = "velvpay";
    const client = getPaymentClient();
    expect(client.id).toBe("velvpay");

    await expect(
      velvpayProvider.initializeCheckout({
        email: "test@example.com",
        amountKobo: 100000,
        currency: "NGN",
        reference: "ref-1",
        callbackUrl: "https://grove.gifts/test",
        metadata: {},
      })
    ).rejects.toThrow("VelvPay not configured");

    await expect(velvpayProvider.verifyTransaction("ref-1")).rejects.toThrow(
      "VelvPay not configured"
    );

    await expect(
      velvpayProvider.resolveBankAccount({
        bankCode: "058",
        accountNumber: "0123456789",
      })
    ).rejects.toThrow("VelvPay not configured");
  });

  it("rejects all requests to /api/webhooks/velvpay until implemented", async () => {
    const req = new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
      method: "POST",
      body: JSON.stringify({ event: "charge.success" }),
    });
    const res = await velvpayWebhookPost(req);
    expect(res.status).toBe(501);
    const json = await res.json();
    expect(json.error).toBe("VelvPay webhook not configured");
  });

  it("shows Velv Pay badge only when PAYMENT_PROVIDER=velvpay and neutral text otherwise", () => {
    expect(getPaymentBadgeContent("velvpay")).toEqual({
      isVelvPay: true,
      label: "Payments by Velv Pay",
      logoSrc: "/brand/velvpay-logo.svg",
    });

    for (const other of ["paystack", "mock"] as const) {
      const content = getPaymentBadgeContent(other);
      expect(content.isVelvPay).toBe(false);
      expect(content.label).toBe("Paid securely online");
      expect(content.logoSrc).toBeNull();
    }
  });
});
