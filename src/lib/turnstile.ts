import { isSecuritySoftMode } from "@/lib/env";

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
      console.warn(
        "[Grove Security Soft Mode] TURNSTILE_SECRET_KEY missing; skipping Turnstile verification."
      );
      return { ok: true };
    }
    if (process.env.NODE_ENV === "production") {
      return { ok: false, error: "Turnstile verification is not configured." };
    }
    console.warn("[Grove Turnstile] TURNSTILE_SECRET_KEY missing; skipping in development.");
    return { ok: true };
  }

  if (!token) {
    if (isSecuritySoftMode()) {
      console.warn(
        "[Grove Security Soft Mode] Missing Turnstile token; skipping Turnstile check."
      );
      return { ok: true };
    }
    return { ok: false, error: "Please complete the human verification check." };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    if (ip) form.set("remoteip", ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      cache: "no-store",
    });
    const json = await res.json();
    if (!json.success) {
      return { ok: false, error: "Human verification failed. Please try again." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Verification service unavailable." };
  }
}
