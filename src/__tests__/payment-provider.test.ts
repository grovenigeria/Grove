import fs from "fs";
import path from "path";
import { describe, expect, it, afterEach, vi } from "vitest";
import {
  getPaymentProcessorDisplayName,
  getPaymentProvider,
  validateRuntimeEnv,
} from "@/lib/env";
import { getPaymentClient, velvpayProvider } from "@/lib/payments";
import { POST as velvpayWebhookPost } from "@/app/api/webhooks/velvpay/route";
import { getPaymentBadgeContent } from "@/components/PaymentBadge";
import { NextRequest } from "next/server";

describe("Payment provider selection & VelvPay skeleton", () => {
  const originalProvider = process.env.PAYMENT_PROVIDER;
  const originalMock = process.env.MOCK_PAYMENTS;

  afterEach(() => {
    vi.unstubAllEnvs();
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

  it("validates PAYMENT_PROVIDER=velvpay | mock and rejects paystack/unknown values", () => {
    process.env.PAYMENT_PROVIDER = "velvpay";
    expect(getPaymentProvider()).toBe("velvpay");
    expect(getPaymentProcessorDisplayName()).toBe("bank transfer via VelvPay");

    process.env.PAYMENT_PROVIDER = "mock";
    expect(getPaymentProvider()).toBe("mock");
    expect(getPaymentProcessorDisplayName()).toBe("our payment processor");

    process.env.PAYMENT_PROVIDER = "paystack";
    expect(() => getPaymentProvider()).toThrow(/Invalid PAYMENT_PROVIDER/);

    process.env.PAYMENT_PROVIDER = "stripe";
    expect(() => getPaymentProvider()).toThrow(/Invalid PAYMENT_PROVIDER/);
  });

  it("fails loudly in production if PAYMENT_PROVIDER is anything other than velvpay", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.PAYMENT_PROVIDER = "mock";
    expect(() => validateRuntimeEnv()).toThrow(/PAYMENT_PROVIDER must be "velvpay" in production/);
  });

  it("removes /api/webhooks/paystack so requests to it return 404", () => {
    const paystackWebhookPath = path.join(
      process.cwd(),
      "src",
      "app",
      "api",
      "webhooks",
      "paystack",
      "route.ts"
    );
    expect(fs.existsSync(paystackWebhookPath)).toBe(false);
  });

  it("throws when VelvPay credentials are missing", async () => {
    process.env.PAYMENT_PROVIDER = "velvpay";
    delete process.env.VELVPAY_PUBLIC_KEY;
    delete process.env.VELVPAY_SECRET_KEY;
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
    ).rejects.toThrow("VelvPay is not configured.");

    await expect(velvpayProvider.verifyTransaction("ref-1")).rejects.toThrow(
      "VelvPay is not configured."
    );

    await expect(
      velvpayProvider.resolveBankAccount({
        bankCode: "058",
        accountNumber: "0123456789",
      })
    ).rejects.toThrow("VelvPay is not configured.");
  });

  it("returns 500 from /api/webhooks/velvpay when webhook secret is missing", async () => {
    delete process.env.VELVPAY_WEBHOOK_SECRET;
    const req = new NextRequest("http://localhost:3000/api/webhooks/velvpay", {
      method: "POST",
      body: JSON.stringify({ event: "charge.success" }),
    });
    const res = await velvpayWebhookPost(req);
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toBe("VelvPay webhook secret not configured");
  });

  it("shows VelvPay badge only when PAYMENT_PROVIDER=velvpay and neutral text otherwise", () => {
    expect(getPaymentBadgeContent("velvpay")).toEqual({
      isVelvPay: true,
      label: "Bank transfer via VelvPay",
      logoSrc: "/brand/velvpay-logo.svg",
    });

    const content = getPaymentBadgeContent("mock");
    expect(content.isVelvPay).toBe(false);
    expect(content.label).toBe("Paid securely online");
    expect(content.logoSrc).toBeNull();
  });
});
