import { z } from "zod";

export type PaymentProviderId = "paystack" | "velvpay" | "mock";

const paymentProviderSchema = z.enum(["paystack", "velvpay", "mock"]);

const prodEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10),
  CRON_SECRET: z.string().min(12),
});

const paystackEnvSchema = z.object({
  PAYSTACK_SECRET_KEY: z.string().min(10),
});

const velvpayEnvSchema = z.object({
  VELVPAY_PUBLIC_KEY: z.string().min(10),
  VELVPAY_SECRET_KEY: z.string().min(10),
  VELVPAY_WEBHOOK_SECRET: z.string().min(10),
});

export function getPaymentProvider(): PaymentProviderId {
  const raw = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  if (raw) {
    const parsed = paymentProviderSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(
        `Invalid PAYMENT_PROVIDER "${raw}". Expected "paystack", "velvpay", or "mock".`
      );
    }
    return parsed.data;
  }
  return process.env.MOCK_PAYMENTS === "true" ? "mock" : "paystack";
}

/**
 * Display name for the active payment processor used in legal pages.
 * Matches the active PAYMENT_PROVIDER.
 */
export function getPaymentProcessorDisplayName(): string {
  const provider = getPaymentProvider();
  if (provider === "paystack") return "Paystack";
  if (provider === "velvpay") return "bank transfer via VelvPay";
  return "our payment processor";
}

export function isPaymentTestMode(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  if (isMockPaymentsEnabled()) return true;
  const provider = getPaymentProvider();
  if (provider === "velvpay") {
    const pub = process.env.VELVPAY_PUBLIC_KEY ?? "";
    return pub.startsWith("PK_TEST_") || pub.toLowerCase().includes("test");
  }
  if (provider === "paystack") {
    const sec = process.env.PAYSTACK_SECRET_KEY ?? "";
    return sec.startsWith("sk_test_");
  }
  return false;
}

export type VelvPayMode = "virtual_account" | "checkout";

export function getVelvPayMode(): VelvPayMode {
  const raw = process.env.VELVPAY_MODE?.trim().toLowerCase();
  return raw === "checkout" ? "checkout" : "virtual_account";
}

export function getVelvPayFallbackEmail(): string {
  return process.env.VELVPAY_FALLBACK_EMAIL?.trim() || "hello@mail.grove.ng";
}

export function getVelvPayVaValidityMinutes(): number {
  const raw = Number(process.env.VELVPAY_VA_VALIDITY_MINUTES ?? "30");
  if (!Number.isFinite(raw)) return 30;
  return Math.max(5, Math.min(60, Math.floor(raw)));
}

export function getVelvPayConfig() {
  return {
    baseUrl: (
      process.env.VELVPAY_API_BASE_URL ||
      process.env.VELVPAY_BASE_URL ||
      "https://api.velvpay.com/api/v1/service"
    ).replace(/\/$/, ""),
    publicKey: process.env.VELVPAY_PUBLIC_KEY ?? "",
    secretKey: process.env.VELVPAY_SECRET_KEY ?? "",
    webhookSecret: process.env.VELVPAY_WEBHOOK_SECRET ?? "",
    encryptionKey: process.env.VELVPAY_ENCRYPTION_KEY || process.env.VELVPAY_SECRET_KEY || "",
    merchantPayerInfoEnabled: process.env.VELVPAY_MERCHANT_PAYER_INFO === "true",
    mode: getVelvPayMode(),
    fallbackEmail: getVelvPayFallbackEmail(),
    vaValidityMinutes: getVelvPayVaValidityMinutes(),
  };
}

let envValidated = false;

/**
 * Boot-time env validation (strict in production, safe warnings in dev).
 * Also verifies no NEXT_PUBLIC_* variable contains SECRET or SERVICE.
 */
export function validateRuntimeEnv(): void {
  if (envValidated) return;
  envValidated = true;

  for (const key of Object.keys(process.env)) {
    if (
      key.startsWith("NEXT_PUBLIC_") &&
      (key.includes("SECRET") || key.includes("SERVICE"))
    ) {
      throw new Error(`Security violation: ${key} must not be exposed as NEXT_PUBLIC_.`);
    }
  }

  const provider = getPaymentProvider();

  if (process.env.NODE_ENV === "production") {
    if (process.env.BANK_RESOLVER_PROVIDER?.trim().toLowerCase() === "mock") {
      throw new Error("BANK_RESOLVER_PROVIDER=mock is forbidden in production.");
    }
    if (
      (process.env.MOCK_PAYMENTS === "true" || provider === "mock") &&
      process.env.ALLOW_MOCK_IN_PROD !== "true"
    ) {
      throw new Error(
        "MOCK_PAYMENTS=true is forbidden in production unless ALLOW_MOCK_IN_PROD=true is set."
      );
    }

    // Only enforce strict prod env checks when running a real server (skip during static next build if keys aren't injected yet)
    if (process.env.NEXT_PHASE !== "phase-production-build") {
      const parsed = prodEnvSchema.safeParse(process.env);
      if (!parsed.success) {
        console.warn(
          "[Grove Env Warning] Missing production variables:",
          parsed.error.issues.map((i) => i.path.join(".")).join(", ")
        );
      }
      if (provider === "paystack") {
        const ps = paystackEnvSchema.safeParse(process.env);
        if (!ps.success) {
          console.warn(
            "[Grove Env Warning] Missing Paystack variables:",
            ps.error.issues.map((i) => i.path.join(".")).join(", ")
          );
        }
      } else if (provider === "velvpay") {
        const vp = velvpayEnvSchema.safeParse(process.env);
        if (!vp.success) {
          console.warn(
            "[Grove Env Warning] Missing VelvPay variables:",
            vp.error.issues.map((i) => i.path.join(".")).join(", ")
          );
        }
      }
    }
  }
}

export function isMockPaymentsEnabled(): boolean {
  return process.env.MOCK_PAYMENTS === "true" || getPaymentProvider() === "mock";
}

export function isTiersModeEnabled(): boolean {
  return process.env.TIERS_MODE_ENABLED === "true";
}

export function isSecuritySoftMode(): boolean {
  return process.env.SECURITY_SOFT_MODE === "true";
}

export const FIXED_BOX_PRICE_KOBO = 100_000; // ₦1,000 fixed per box
export const FIXED_BOX_PRICE_NAIRA = 1_000;

export function getPlatformFeePercent(): number {
  const raw = Number(process.env.PLATFORM_FEE_PERCENT ?? "4");
  if (!Number.isFinite(raw) || raw < 0 || raw > 25) return 4;
  return raw;
}

export function getMinGiftKobo(): number {
  const raw = Number(process.env.MIN_GIFT_KOBO ?? "50000");
  return Number.isFinite(raw) && raw >= 10000 ? raw : 50000; // ₦500 default
}

export function getMaxGiftKobo(): number {
  const raw = Number(process.env.MAX_GIFT_KOBO ?? "20000000");
  return Number.isFinite(raw) && raw >= 100000 ? raw : 20000000; // ₦200,000 default
}

export function getMaxBoxesPerGift(): number {
  const raw = Number(process.env.MAX_BOXES_PER_GIFT ?? "200");
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 200;
}

export function getGiftInitIpLimit(): number {
  const raw = Number(process.env.GIFT_INIT_IP_MAX ?? "20");
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 20;
}

export function getGiftInitIpTreeLimit(): number {
  const raw = Number(process.env.GIFT_INIT_IP_TREE_MAX ?? "10");
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 10;
}

export function getGiftInitWindowSec(): number {
  const raw = Number(process.env.GIFT_INIT_WINDOW_SEC ?? "600");
  return Number.isFinite(raw) && raw >= 60 ? Math.floor(raw) : 600;
}

export function getPayoutHoldHours(): number {
  const raw = Number(
    process.env.PAYOUT_BANK_CHANGE_HOLD_HOURS ??
      process.env.PAYOUT_HOLD_HOURS ??
      "48"
  );
  return Number.isFinite(raw) && raw >= 0 ? raw : 48;
}

export function getNewAccountHoldDays(): number {
  const raw = Number(process.env.NEW_ACCOUNT_HOLD_DAYS ?? "7");
  return Number.isFinite(raw) && raw >= 0 ? raw : 7;
}

export function getDailyPayoutCapKobo(): number {
  const raw = Number(process.env.DAILY_PAYOUT_CAP_KOBO ?? "50000000");
  return Number.isFinite(raw) && raw > 0 ? raw : 50000000; // ₦500,000 default
}

export function getMinPayoutNaira(): number {
  const raw = Number(process.env.MIN_PAYOUT_NAIRA ?? "500");
  return Number.isFinite(raw) && raw >= 100 ? Math.floor(raw) : 500;
}

export function getMinPayoutKobo(): number {
  return getMinPayoutNaira() * 100;
}

export function getMinUnitPriceNaira(): number {
  const raw = Number(process.env.MIN_UNIT_PRICE_NAIRA ?? "500");
  return Number.isFinite(raw) && raw >= 100 ? Math.floor(raw) : 500;
}

export function getMinUnitPriceKobo(): number {
  return getMinUnitPriceNaira() * 100;
}

export function getMaxUnitPriceNaira(): number {
  const raw = Number(process.env.MAX_UNIT_PRICE_NAIRA ?? "100000");
  return Number.isFinite(raw) && raw >= getMinUnitPriceNaira() ? Math.floor(raw) : 100000;
}

export function getMaxUnitPriceKobo(): number {
  return getMaxUnitPriceNaira() * 100;
}

export function getMinCustomAmountNaira(): number {
  const raw = Number(process.env.MIN_CUSTOM_AMOUNT_NAIRA ?? "500");
  return Number.isFinite(raw) && raw >= 100 ? Math.floor(raw) : 500;
}

export function getMinCustomAmountKobo(): number {
  return getMinCustomAmountNaira() * 100;
}

export function getRecentAuthMaxAgeMs(): number {
  const raw = Number(process.env.RECENT_AUTH_MAX_AGE_MINUTES ?? "15");
  const mins = Number.isFinite(raw) && raw >= 1 && raw <= 1440 ? raw : 15;
  return mins * 60 * 1000;
}

export function getAdminRecentAuthMaxAgeMs(): number {
  const raw = Number(process.env.ADMIN_RECENT_AUTH_MINUTES ?? "60");
  const mins = Number.isFinite(raw) && raw >= 1 && raw <= 1440 ? raw : 60;
  return mins * 60 * 1000;
}

export function getPaystackWebhookSecret(): string {
  if (process.env.PAYSTACK_SECRET_KEY) {
    return process.env.PAYSTACK_SECRET_KEY;
  }
  if (isMockPaymentsEnabled()) {
    return "grove_mock_paystack_secret";
  }
  return "";
}

export function getPaystackAllowedIps(): string[] {
  return (process.env.PAYSTACK_WEBHOOK_IPS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
