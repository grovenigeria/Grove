"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { PasswordInput } from "@/components/ui/password-input";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "grove_reset_flow_v1";
const IS_DEV = process.env.NODE_ENV !== "production";

type ResetStep = "email" | "code" | "password";

function getPasswordStrength(pw: string): { label: string; color: string } {
  if (pw.length < 10) return { label: "Too short (min 10 chars)", color: "text-[#FF6B35]" };
  const hasUpper = /[A-Z]/.test(pw);
  const hasNum = /\d/.test(pw);
  const hasSym = /[^A-Za-z0-9]/.test(pw);
  const score = [pw.length >= 12, hasUpper, hasNum, hasSym].filter(Boolean).length;
  if (score >= 3) return { label: "Strong password", color: "text-[#12372A]" };
  return { label: "Fair — add uppercase, numbers, or symbols", color: "text-[#6B4A2F]" };
}

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legacyCode = searchParams.get("code");
  const callbackErr = searchParams.get("error");

  const [step, setStep] = useState<ResetStep>("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [failureCount, setFailureCount] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(
    legacyCode || callbackErr ? "This link has expired, request a new code." : null
  );
  const [error, setError] = useState<string | null>(null);

  // Restore step/email on reload so reload mid-flow never blanks out
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { step?: ResetStep; email?: string };
        queueMicrotask(() => {
          if (parsed.email) setEmail(parsed.email);
          if (parsed.step === "code" || parsed.step === "password") {
            setStep(parsed.step);
          }
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ step, email }));
    } catch {
      // Ignore storage errors
    }
  }, [step, email]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  async function handleSendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = createClient();
    if (!supabase) {
      setError("Authentication is not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const guardRes = await fetch("/api/auth/guard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset",
          turnstileToken: turnstileToken || undefined,
          failureCount,
        }),
      });
      if (!guardRes.ok) {
        const gJson = await guardRes.json().catch(() => ({}));
        setError(gJson.error || "Too many attempts. Please wait and try again.");
        return;
      }

      await supabase.auth.resetPasswordForEmail(email.trim());

      // Always show the same neutral message — never reveal whether the email exists
      setStep("code");
      setOtpCode("");
      setResendCooldown(60);
      setMessage("If an account exists for that email, we've sent a 6-digit code.");
    } finally {
      setLoading(false);
    }
  }

  const verifyRecoveryCode = useCallback(
    async (tokenValue: string) => {
      if (tokenValue.length !== 6 || loading) return;
      setError(null);
      setMessage(null);

      const supabase = createClient();
      if (!supabase) {
        setError("Authentication is not configured yet.");
        return;
      }

      setLoading(true);
      try {
        const guardRes = await fetch("/api/auth/guard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "otp_verify", failureCount }),
        });
        if (!guardRes.ok) {
          const gJson = await guardRes.json().catch(() => ({}));
          setError(gJson.error || "Too many attempts. Please wait and try again.");
          return;
        }

        const { error: verifyErr } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: tokenValue,
          type: "recovery",
        });

        if (verifyErr) {
          setFailureCount((c) => c + 1);
          const lower = verifyErr.message.toLowerCase();
          if (lower.includes("expired")) {
            setError("That code has expired (codes last 10 minutes). Tap Resend code.");
          } else if (lower.includes("rate") || lower.includes("too many")) {
            setError("Too many attempts. Please wait a few minutes and try again.");
          } else if (IS_DEV) {
            setError(`[recovery:verify] ${verifyErr.message}`);
          } else {
            setError("Incorrect 6-digit code. Please check and try again.");
          }
          return;
        }

        setStep("password");
        setMessage("Code verified. Choose a new password below.");
      } finally {
        setLoading(false);
      }
    },
    [email, failureCount, loading]
  );

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (password.length < 10) {
      setError("Use at least 10 characters for your new password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Authentication is not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) {
        setError(IS_DEV ? `[updateUser] ${updErr.message}` : "Could not update password. Request a new code.");
        return;
      }

      await supabase.auth.signOut({ scope: "others" }).catch(() => {});
      await fetch("/api/auth/password-changed", { method: "POST" }).catch(() => {});

      try {
        window.sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }

      router.push("/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const strength = getPasswordStrength(password);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="nb-card rounded-[20px] bg-white p-6 sm:p-8 space-y-5">
        <div>
          <Logo variant="color" size="sm" />
        </div>

        <div>
          <h1 className="font-display text-3xl">
            {step === "password" ? "Set a new password" : "Reset password"}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#111]/75">
            {step === "email"
              ? "Enter your email and we'll send you a 6-digit code."
              : step === "code"
                ? `Enter the 6-digit code for ${email}`
                : "Choose a strong password (at least 10 characters)."}
          </p>
        </div>

        {step === "email" && (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="mb-1.5 block text-xs font-bold uppercase">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
              />
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} size="invisible" />

            {error && (
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#7BD389] p-3 text-xs font-bold">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 text-base font-bold text-[#111]"
            >
              {loading ? "Sending code..." : "Send code"}
            </button>

            <div className="text-center">
              <Link href="/login" className="text-xs font-bold underline">
                Back to sign in
              </Link>
            </div>
          </form>
        )}

        {step === "code" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifyRecoveryCode(otpCode);
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="recovery-code" className="mb-1.5 block text-xs font-bold uppercase">
                6-digit verification code
              </label>
              <input
                id="recovery-code"
                type="text"
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setOtpCode(digits);
                  if (digits.length === 6) {
                    void verifyRecoveryCode(digits);
                  }
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData
                    .getData("text")
                    .replace(/\D/g, "")
                    .slice(0, 6);
                  if (pasted) {
                    e.preventDefault();
                    setOtpCode(pasted);
                    if (pasted.length === 6) {
                      void verifyRecoveryCode(pasted);
                    }
                  }
                }}
                placeholder="000000"
                className="nb-input w-full px-4 py-3 text-center font-body text-2xl font-bold tracking-[0.4em] tabular-nums"
              />
            </div>

            {error && (
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#7BD389] p-3 text-xs font-bold">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 text-base font-bold text-[#111] disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify code"}
            </button>

            <div className="flex items-center justify-between text-xs font-bold">
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={() => void handleSendCode()}
                className="underline disabled:no-underline disabled:opacity-50"
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setOtpCode("");
                  setError(null);
                  setMessage(null);
                }}
                className="underline"
              >
                Use a different email
              </button>
            </div>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label htmlFor="new-pw" className="mb-1.5 block text-xs font-bold uppercase">
                New password
              </label>
              <PasswordInput
                id="new-pw"
                required
                autoComplete="new-password"
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 10 characters"
                className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
              />
              {password.length > 0 && (
                <p className={`mt-1 text-xs font-bold ${strength.color}`}>
                  {strength.label}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="confirm-pw" className="mb-1.5 block text-xs font-bold uppercase">
                Confirm new password
              </label>
              <PasswordInput
                id="confirm-pw"
                required
                autoComplete="new-password"
                minLength={10}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat your new password"
                className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
              />
            </div>

            {error && (
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 text-base font-bold text-[#111]"
            >
              {loading ? "Saving..." : "Save new password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <Suspense
        fallback={
          <main className="mx-auto max-w-md px-4 py-16">
            <div className="nb-card rounded-[20px] bg-white p-8 text-center font-bold">
              Loading password reset...
            </div>
          </main>
        }
      >
        <ResetPasswordForm />
      </Suspense>
      <Footer />
    </div>
  );
}
