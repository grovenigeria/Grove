import fs from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";
import {
  createSingleFlightGuard,
  isUserEmailConfirmed,
  mapOtpError,
  sanitizeOtpCode,
} from "@/lib/auth-otp";

describe("auth OTP verification & unconfirmed login guard", () => {
  it("prevents double-submit on concurrent OTP verification calls", async () => {
    const guard = createSingleFlightGuard();
    const verifyOtp = vi.fn(
      () => new Promise<{ ok: boolean }>((resolve) => setTimeout(() => resolve({ ok: true }), 10))
    );

    const [first, second] = await Promise.all([
      guard.run(() => verifyOtp()),
      guard.run(() => verifyOtp()),
    ]);

    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(first).toEqual({ ok: true });
    expect(second).toBeUndefined();

    // After completion, a subsequent call is allowed
    const third = await guard.run(() => verifyOtp());
    expect(verifyOtp).toHaveBeenCalledTimes(2);
    expect(third).toEqual({ ok: true });
  });

  it("strips spaces and non-digits from OTP codes", () => {
    expect(sanitizeOtpCode(" 12 3-4a56 78")).toBe("123456");
    expect(sanitizeOtpCode("ab12cd")).toBe("12");
  });

  it("maps Supabase OTP error codes cleanly", () => {
    expect(mapOtpError({ code: "otp_expired", message: "Token has expired" }, false)).toBe(
      "That code has expired. Request a new one."
    );
    expect(mapOtpError({ code: "invalid", message: "Invalid token" }, false)).toBe(
      "That code isn't right."
    );
    expect(mapOtpError({ code: "unexpected_failure", message: "Server down" }, false)).toBe(
      "Something went wrong, try again."
    );
  });

  it("blocks unconfirmed users (email_confirmed_at is null) and allows confirmed users", () => {
    expect(isUserEmailConfirmed(null)).toBe(false);
    expect(isUserEmailConfirmed({ email_confirmed_at: null })).toBe(false);
    expect(isUserEmailConfirmed({ email_confirmed_at: "" })).toBe(false);
    expect(isUserEmailConfirmed({ email_confirmed_at: "2026-12-23T22:00:00Z" })).toBe(true);
  });

  it("locks OTP form submitting state on success until router.replace navigation and falls back to getSession", () => {
    const loginSrc = fs.readFileSync(
      path.join(process.cwd(), "src", "app", "login", "page.tsx"),
      "utf8"
    );
    expect(loginSrc).toContain("if (!succeeded)");
    expect(loginSrc).toContain("verifyingRef.current = false");
    expect(loginSrc).toContain("setSubmitting(false)");
    expect(loginSrc).toContain("router.replace(redirectTo)");
    expect(loginSrc).toContain("supabase.auth.getSession()");
    expect(loginSrc).toContain("disabled={submitting || loading || otpCode.length !== 6}");
  });
});
