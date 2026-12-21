import { z } from "zod";

const prodEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10),
  PAYSTACK_SECRET_KEY: z.string().min(10),
  CRON_SECRET: z.string().min(12),
});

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

  if (process.env.NODE_ENV === "production") {
    if (
      process.env.MOCK_PAYMENTS === "true" &&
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
    }
  }
}

export function isMockPaymentsEnabled(): boolean {
  return process.env.MOCK_PAYMENTS === "true";
}

export function isTiersModeEnabled(): boolean {
  return process.env.TIERS_MODE_ENABLED === "true";
}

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
  const raw = Number(process.env.MAX_BOXES_PER_GIFT ?? "50");
  return Number.isFinite(raw) && raw >= 1 && raw <= 100 ? Math.floor(raw) : 50;
}

export function getPayoutHoldHours(): number {
  const raw = Number(process.env.PAYOUT_HOLD_HOURS ?? "48");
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
