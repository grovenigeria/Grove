import { isSecuritySoftMode } from "@/lib/env";
import { logStructured } from "@/lib/logger";

/**
 * Server-side Cloudflare Turnstile verification.
 * When SECURITY_SOFT_MODE=true, missing Turnstile keys log a warning and skip verification.
 * Otherwise fails closed in production when TURNSTILE_SECRET_KEY is missing.
 */
export async function verifyTurnstileToken(
  token: string | undefined | null,
  ip?: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    if (isSecuritySoftMode()) {
      logStructured("warn", "turnstile_soft_mode_missing_secret", {
        softMode: true,
      });
      return { ok: true };
    }
    if (process.env.NODE_ENV === "production") {
      logStructured("error", "turnstile_missing_secret_prod", {});
      return { ok: false, error: "Turnstile verification is not configured." };
    }
    return { ok: true };
  }

  if (!token) {
    if (isSecuritySoftMode()) {
      logStructured("warn", "turnstile_soft_mode_missing_token", {
        softMode: true,
      });
      return { ok: true };
    }
    logStructured("warn", "turnstile_missing_token", {});
    return { ok: false, error: "Please complete the human verification check." };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    if (ip && ip !== "unknown") form.set("remoteip", ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      cache: "no-store",
    });
    const json = await res.json();
    if (!json.success) {
      logStructured("warn", "turnstile_siteverify_failed", {
        status: res.status,
        errorCodes: Array.isArray(json["error-codes"]) ? json["error-codes"] : [],
      });
      return { ok: false, error: "Human verification failed. Please try again." };
    }
    return { ok: true };
  } catch (err) {
    logStructured("error", "turnstile_siteverify_network_error", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return { ok: false, error: "Verification service unavailable." };
  }
}
