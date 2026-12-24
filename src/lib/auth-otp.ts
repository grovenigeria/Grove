export function sanitizeOtpCode(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}

export function mapOtpError(
  err: { code?: string | null; message?: string | null } | null | undefined,
  isDev = process.env.NODE_ENV !== "production"
): string {
  const code = String(err?.code ?? "").toLowerCase();
  const msg = String(err?.message ?? "").toLowerCase();

  if (isDev && err) {
    console.warn("[auth:otp_error]", { code: err.code ?? null, message: err.message ?? null });
  }

  if (code === "otp_expired" || msg.includes("expired")) {
    return "That code has expired. Request a new one.";
  }

  if (
    code === "invalid" ||
    code === "otp_disabled" ||
    code === "token_invalid" ||
    code === "validation_failed" ||
    msg.includes("invalid") ||
    msg.includes("incorrect")
  ) {
    return "That code isn't right.";
  }

  return "Something went wrong, try again.";
}

export function isUserEmailConfirmed(
  user: { email_confirmed_at?: string | null } | null | undefined
): boolean {
  return Boolean(user && typeof user.email_confirmed_at === "string" && user.email_confirmed_at.length > 0);
}

/**
 * Synchronous single-flight guard to prevent double-submit on OTP verification.
 */
export function createSingleFlightGuard() {
  let active = false;
  return {
    isPending: () => active,
    run: async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
      if (active) return undefined;
      active = true;
      try {
        return await fn();
      } finally {
        active = false;
      }
    },
  };
}
