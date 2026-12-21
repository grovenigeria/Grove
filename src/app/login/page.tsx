"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const wantsSignUp = searchParams.get("mode") === "signup";

  const [mode, setMode] = useState<"otp" | "password" | "reset">(
    wantsSignUp ? "password" : "otp"
  );
  const [otpStep, setOtpStep] = useState<"email" | "code">("email");
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [isSignUp, setIsSignUp] = useState(wantsSignUp);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [failureCount, setFailureCount] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const verifyOtpCode = useCallback(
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
          type: "email",
        });

        if (verifyErr) {
          setFailureCount((c) => c + 1);
          const msg = verifyErr.message.toLowerCase();
          if (msg.includes("expired")) {
            setError("That code has expired. Tap Resend code to get a new one.");
          } else {
            setError("Incorrect 6-digit code. Please check and try again.");
          }
          return;
        }

        router.push(redirectTo);
        router.refresh();
      } finally {
        setLoading(false);
      }
    },
    [email, failureCount, loading, redirectTo, router]
  );

  async function handleSendOtp(e?: React.FormEvent) {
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
          action: "otp_send",
          turnstileToken: turnstileToken || undefined,
          failureCount,
        }),
      });
      if (!guardRes.ok) {
        const gJson = await guardRes.json().catch(() => ({}));
        setError(gJson.error || "Too many attempts. Please wait and try again.");
        return;
      }

      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });

      if (otpErr) {
        setError("Could not send code right now. Please try again.");
        return;
      }

      setOtpStep("code");
      setOtpCode("");
      setResendCooldown(30);
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (mode === "password" && isSignUp && password.length < 10) {
      setError("Use at least 10 characters for your password.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Authentication is not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const action = mode === "reset" ? "reset" : isSignUp ? "signup" : "signin";
      const guardRes = await fetch("/api/auth/guard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          turnstileToken: turnstileToken || undefined,
          failureCount,
        }),
      });

      if (!guardRes.ok) {
        const gJson = await guardRes.json().catch(() => ({}));
        setError(gJson.error || "Too many attempts. Please wait and try again.");
        return;
      }

      if (mode === "reset") {
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        setMessage("If an account exists for that email, a reset link is on the way.");
      } else if (isSignUp) {
        const { error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              redirectTo
            )}`,
          },
        });
        if (signUpErr) {
          setError("Could not create account. Please check your details or sign in.");
        } else {
          setMessage("Account created! Check your email for your verification code.");
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) {
          setFailureCount((c) => c + 1);
          setError("Invalid email or password.");
        } else {
          router.push(redirectTo);
          router.refresh();
        }
      }
    } finally {
      setLoading(false);
    }
  }

  const showTurnstile =
    (mode === "otp" && otpStep === "email") ||
    (mode === "password" && isSignUp) ||
    failureCount >= 3;

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="nb-card rounded-[20px] bg-white p-6 sm:p-8">
        <div className="mb-4">
          <Logo variant="color" size="sm" />
        </div>
        <h1 className="font-display text-3xl">
          {mode === "reset" ? "Reset password" : "Sign in to Grove"}
        </h1>
        <p className="mt-1 text-sm font-medium text-[#111]/75">
          {mode === "reset"
            ? "Enter your email to receive a password reset code."
            : "Create trees, track gifts, and request payouts."}
        </p>

        {/* Mode Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("otp");
              setOtpStep("email");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-[12px] py-2 text-xs font-bold transition-colors ${
              mode === "otp" ? "border-[2px] border-[#111] bg-[#7BD389]" : ""
            }`}
          >
            6-Digit Code
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("password");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-[12px] py-2 text-xs font-bold transition-colors ${
              mode === "password" || mode === "reset"
                ? "border-[2px] border-[#111] bg-[#7BD389]"
                : ""
            }`}
          >
            Email + Password
          </button>
        </div>

        {mode === "otp" && otpStep === "code" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifyOtpCode(otpCode);
            }}
            className="mt-5 space-y-4"
          >
            <p className="text-sm font-semibold text-[#111]">
              Enter the 6-digit code we sent to <span className="font-bold">{email}</span>
            </p>

            <div>
              <label htmlFor="otp-code" className="mb-1.5 block text-xs font-bold uppercase">
                6-digit verification code
              </label>
              <input
                id="otp-code"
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
                    void verifyOtpCode(digits);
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
                      void verifyOtpCode(pasted);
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

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111] disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Sign In"}
            </button>

            <div className="flex items-center justify-between text-xs font-bold">
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={() => void handleSendOtp()}
                className="underline disabled:no-underline disabled:opacity-50"
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpStep("email");
                  setOtpCode("");
                  setError(null);
                }}
                className="underline"
              >
                Use a different email
              </button>
            </div>
          </form>
        ) : mode === "otp" ? (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-bold uppercase">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
              />
            </div>

            {showTurnstile && <TurnstileWidget onVerify={setTurnstileToken} />}

            {error && (
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111]"
            >
              {loading ? "Sending code..." : "Send 6-digit code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-bold uppercase">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
              />
            </div>

            {mode === "password" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-bold uppercase">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("reset");
                      setError(null);
                      setMessage(null);
                    }}
                    className="text-xs font-bold text-[#FF6B35] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={isSignUp ? 10 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 10 characters"
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
                />
                {isSignUp && (
                  <p className="mt-1 text-xs text-[#111]/65">
                    Use at least 10 characters. Avoid reusing passwords from other sites.
                  </p>
                )}
              </div>
            )}

            {showTurnstile && <TurnstileWidget onVerify={setTurnstileToken} />}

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
              className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111]"
            >
              {loading
                ? "Working..."
                : mode === "reset"
                  ? "Send Reset Link"
                  : isSignUp
                    ? "Create Account"
                    : "Sign In"}
            </button>

            {mode === "password" && (
              <button
                type="button"
                onClick={() => setIsSignUp((v) => !v)}
                className="w-full text-center text-xs font-bold underline"
              >
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "Need an account? Sign up"}
              </button>
            )}

            {mode === "reset" && (
              <button
                type="button"
                onClick={() => setMode("password")}
                className="w-full text-center text-xs font-bold underline"
              >
                Back to sign in
              </button>
            )}
          </form>
        )}
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <Suspense fallback={<div className="p-12 text-center font-bold">Loading...</div>}>
        <LoginForm />
      </Suspense>
      <Footer />
    </div>
  );
}
