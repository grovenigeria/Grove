"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { logAuthRedirectDecision } from "@/lib/auth-session";
import { PasswordInput } from "@/components/ui/password-input";
import { ButtonSpinner } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import {
  isUserEmailConfirmed,
  mapOtpError,
  sanitizeOtpCode,
} from "@/lib/auth-otp";

const IS_DEV = process.env.NODE_ENV !== "production";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const wantsSignUp = searchParams.get("mode") === "signup";
  const otpFlagEnabled = process.env.NEXT_PUBLIC_OTP_LOGIN === "true";

  const [mode, setMode] = useState<"otp" | "password" | "reset">("password");
  const [verifyFlow, setVerifyFlow] = useState<"none" | "signup" | "email">("none");
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const verifyingRef = useRef(false);

  const [isSignUp, setIsSignUp] = useState(wantsSignUp);
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");
  const [usernameReason, setUsernameReason] = useState<string | null>(null);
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

  useEffect(() => {
    if (!isSignUp) return;
    const clean = username.trim().toLowerCase();
    if (clean.length < 3) {
      queueMicrotask(() => {
        setUsernameStatus("idle");
        setUsernameReason(null);
      });
      return;
    }
    queueMicrotask(() => setUsernameStatus("checking"));
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/username?check=${encodeURIComponent(clean)}`);
        const data = await res.json();
        setUsernameStatus(data.available ? "available" : "taken");
        setUsernameReason(data.reason ?? null);
      } catch {
        setUsernameStatus("idle");
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [isSignUp, username]);

  const verifyCode = useCallback(
    async (rawTokenValue: string) => {
      const tokenValue = sanitizeOtpCode(rawTokenValue);
      if (tokenValue.length !== 6 || verifyingRef.current || submitting || verifyFlow === "none") {
        return;
      }

      const supabase = createClient();
      if (!supabase) {
        setError("Authentication is not configured yet.");
        return;
      }

      verifyingRef.current = true;
      setSubmitting(true);
      setError(null);
      setMessage(null);
      let succeeded = false;
      try {
        const guardRes = await fetch("/api/auth/guard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "otp_verify", failureCount }),
        });
        if (!guardRes.ok) {
          const gJson = await guardRes.json().catch(() => ({}));
          setError(
            gJson.error || "Too many verification attempts. Please wait and try again."
          );
          return;
        }

        const otpType = verifyFlow === "signup" ? "signup" : "email";
        const { error: verifyErr } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: tokenValue,
          type: otpType,
        });

        if (verifyErr) {
          const msgLower = (verifyErr.message ?? "").toLowerCase();
          const codeLower = ((verifyErr as { code?: string }).code ?? "").toLowerCase();
          const looksExpiredOrUsed =
            codeLower.includes("expired") ||
            msgLower.includes("expired") ||
            msgLower.includes("used");

          if (looksExpiredOrUsed) {
            const { data: sessionData } = await supabase.auth.getSession().catch(() => ({
              data: { session: null },
            }));
            if (sessionData?.session) {
              succeeded = true;
              if (verifyFlow === "signup" && username.trim().length >= 3) {
                await fetch("/api/auth/username", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ username: username.trim().toLowerCase() }),
                }).catch(() => {});
              }
              router.replace(redirectTo);
              router.refresh();
              return;
            }
          }

          setFailureCount((c) => c + 1);
          setError(mapOtpError(verifyErr, IS_DEV));
          return;
        }

        succeeded = true;
        if (verifyFlow === "signup" && username.trim().length >= 3) {
          await fetch("/api/auth/username", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: username.trim().toLowerCase() }),
          }).catch(() => {});
        }

        router.replace(redirectTo);
        router.refresh();
      } catch {
        setError("Network error. Please try again.");
      } finally {
        if (!succeeded) {
          verifyingRef.current = false;
          setSubmitting(false);
        }
      }
    },
    [email, failureCount, redirectTo, router, submitting, username, verifyFlow]
  );

  async function handleResendCode() {
    if (resendCooldown > 0 || loading || verifyFlow === "none") return;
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

      if (verifyFlow === "signup") {
        const { error: resendErr } = await supabase.auth.resend({
          type: "signup",
          email: email.trim(),
        });
        if (resendErr) {
          setError(
            IS_DEV
              ? `[resend:signup] ${resendErr.message}`
              : "Could not resend verification code. Please wait a moment."
          );
          return;
        }
      } else {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: true },
        });
        if (otpErr) {
          setError(
            IS_DEV
              ? `[resend:email] ${otpErr.message}`
              : "Could not resend code. Please try again."
          );
          return;
        }
      }

      setResendCooldown(60);
      setMessage("A new 6-digit verification code was sent.");
    } finally {
      setLoading(false);
    }
  }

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
        setError(IS_DEV ? `[otp_send] ${otpErr.message}` : "Could not send code right now.");
        return;
      }

      setVerifyFlow("email");
      setOtpCode("");
      setResendCooldown(60);
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (mode === "password" && isSignUp) {
      const cleanU = username.trim().toLowerCase();
      if (!/^[a-z0-9_-]{3,30}$/.test(cleanU)) {
        setError(
          "Username must be 3–30 lowercase letters, numbers, hyphens (-), or underscores (_)."
        );
        return;
      }
      if (usernameStatus === "taken") {
        setError(usernameReason || "That username is already taken or reserved.");
        return;
      }
      if (password.length < 10) {
        setError("Use at least 10 characters for your password.");
        return;
      }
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
        setError(
          IS_DEV
            ? `[guard:${action}] ${gJson.error || guardRes.statusText}`
            : gJson.error || "Too many attempts. Please wait and try again."
        );
        return;
      }

      if (mode === "reset") {
        await supabase.auth.resetPasswordForEmail(email.trim());
        setVerifyFlow("none");
        router.push("/reset-password");
      } else if (isSignUp) {
        const cleanU = username.trim().toLowerCase();
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username: cleanU },
          },
        });
        if (signUpErr) {
          const lower = signUpErr.message.toLowerCase();
          if (lower.includes("already registered") || lower.includes("already exists")) {
            setError("An account with this email already exists. Try signing in instead.");
          } else {
            setError(
              IS_DEV
                ? `[signup] ${signUpErr.message}`
                : "Could not create account. Please check your details or sign in."
            );
          }
        } else if (signUpData.user && (signUpData.user.identities?.length ?? 1) === 0) {
          setError("An account with this email already exists. Try signing in instead.");
        } else if (signUpData.session) {
          if (cleanU.length >= 3) {
            await fetch("/api/auth/username", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username: cleanU }),
            }).catch(() => {});
          }
          router.push(redirectTo);
          router.refresh();
        } else {
          setVerifyFlow("signup");
          setOtpCode("");
          setResendCooldown(60);
        }
      } else {
        const { data: signInData, error: signInErr } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
        if (signInErr) {
          const lower = signInErr.message.toLowerCase();
          if (lower.includes("email not confirmed") || lower.includes("not confirmed")) {
            await supabase.auth.resend({
              type: "signup",
              email: email.trim(),
            });
            setVerifyFlow("signup");
            setOtpCode("");
            setResendCooldown(60);
            setMessage("Your email isn't confirmed yet. We just sent a new 6-digit code.");
            return;
          }
          setFailureCount((c) => c + 1);
          setError(IS_DEV ? `[signin] ${signInErr.message}` : "Invalid email or password.");
        } else if (signInData.user && !isUserEmailConfirmed(signInData.user)) {
          logAuthRedirectDecision({
            reason: "login_unconfirmed_email_signout",
            route: "/login",
            errorCode: "email_not_confirmed",
          });
          await supabase.auth.signOut();
          await supabase.auth.resend({
            type: "signup",
            email: email.trim(),
          });
          setVerifyFlow("signup");
          setOtpCode("");
          setResendCooldown(60);
          setMessage("Your email isn't confirmed yet. We just sent a new 6-digit code.");
          return;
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
    verifyFlow !== "none" ||
    (otpFlagEnabled && mode === "otp") ||
    (mode === "password" && isSignUp) ||
    failureCount >= 3;

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="nb-card rounded-[20px] bg-white p-6 sm:p-8">
        <div className="mb-4">
          <Logo variant="color" size="sm" />
        </div>
        <h1 className="font-display text-3xl">
          {verifyFlow !== "none"
            ? "Verify your email"
            : mode === "reset"
              ? "Reset password"
              : isSignUp
                ? "Create your Grove account"
                : "Sign in to Grove"}
        </h1>
        <p className="mt-1 text-sm font-medium text-[#111]/75">
          {verifyFlow !== "none"
            ? `Enter the 6-digit code we sent to ${email}`
            : mode === "reset"
              ? "Enter your email and we'll send you a 6-digit code."
              : "Create trees, track gifts, and request payouts."}
        </p>

        {/* Mode Tabs: only shown when NEXT_PUBLIC_OTP_LOGIN=true and not mid-verification */}
        {otpFlagEnabled && verifyFlow === "none" && (
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-1">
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
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setError(null);
                setMessage(null);
              }}
              className={`rounded-[12px] py-2 text-xs font-bold transition-colors ${
                mode === "otp" ? "border-[2px] border-[#111] bg-[#7BD389]" : ""
              }`}
            >
              6-Digit Code
            </button>
          </div>
        )}

        {verifyFlow !== "none" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (submitting || verifyingRef.current) return;
              void verifyCode(otpCode);
            }}
            className="mt-5 space-y-4"
          >
            <div>
              <label htmlFor="otp-code" className="mb-1.5 block text-xs font-bold uppercase">
                6-digit verification code
              </label>
              <input
                id="otp-code"
                type="text"
                autoFocus
                disabled={submitting || loading}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (submitting || verifyingRef.current)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  if (submitting || verifyingRef.current) return;
                  const digits = sanitizeOtpCode(e.target.value);
                  setOtpCode(digits);
                  if (digits.length === 6) {
                    void verifyCode(digits);
                  }
                }}
                onPaste={(e) => {
                  if (submitting || verifyingRef.current) {
                    e.preventDefault();
                    return;
                  }
                  const pasted = sanitizeOtpCode(e.clipboardData.getData("text"));
                  if (pasted) {
                    e.preventDefault();
                    setOtpCode(pasted);
                    if (pasted.length === 6) {
                      void verifyCode(pasted);
                    }
                  }
                }}
                placeholder="000000"
                className="nb-input w-full px-4 py-3 text-center font-body text-2xl font-bold tracking-[0.4em] tabular-nums disabled:opacity-60"
              />
            </div>

            {showTurnstile && <TurnstileWidget onVerify={setTurnstileToken} size="invisible" />}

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
              disabled={submitting || loading || otpCode.length !== 6}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center gap-2 bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <ButtonSpinner />
                  <span>Verifying...</span>
                </>
              ) : (
                <span>Verify &amp; Continue</span>
              )}
            </button>

            <div className="flex items-center justify-between text-xs font-bold">
              <button
                type="button"
                disabled={resendCooldown > 0 || submitting || loading}
                onClick={() => void handleResendCode()}
                className="underline disabled:no-underline disabled:opacity-50"
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (submitting) return;
                  setVerifyFlow("none");
                  setOtpCode("");
                  setError(null);
                  setMessage(null);
                }}
                className="underline disabled:opacity-50"
              >
                Use a different email
              </button>
            </div>
          </form>
        ) : otpFlagEnabled && mode === "otp" ? (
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
            {mode === "password" && isSignUp && (
              <div>
                <label htmlFor="signup-username" className="mb-1.5 block text-xs font-bold uppercase">
                  Your Grove Username
                </label>
                <div className="flex items-center gap-2">
                  <span className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5] px-3 py-2.5 text-xs font-bold">
                    grove.ng/
                  </span>
                  <input
                    id="signup-username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={username}
                    onChange={(e) =>
                      setUsername(
                        e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "")
                      )
                    }
                    placeholder="yourname"
                    className="nb-input min-w-0 flex-1 px-3.5 py-2.5 text-sm font-bold"
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#111]/65">3–30 chars: a-z, 0-9, -, _</span>
                  {usernameStatus === "checking" && (
                    <span className="text-[#111]/60">Checking...</span>
                  )}
                  {usernameStatus === "available" && (
                    <span className="text-emerald-700">Available</span>
                  )}
                  {usernameStatus === "taken" && (
                    <span className="text-[#FF6B35]">
                      {usernameReason || "Unavailable"}
                    </span>
                  )}
                </div>
              </div>
            )}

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

            {mode === "password" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-bold uppercase">
                    Password
                  </label>
                  <Link
                    href="/reset-password"
                    className="text-xs font-bold text-[#FF6B35] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <PasswordInput
                  id="login-password"
                  required
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  minLength={isSignUp ? 10 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignUp ? "At least 10 characters" : "Enter your password"}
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
                  ? "Send code"
                  : isSignUp
                    ? "Create account"
                    : "Sign in"}
            </button>

            {mode === "password" && (
              <button
                type="button"
                onClick={() => {
                  setIsSignUp((v) => !v);
                  setError(null);
                  setMessage(null);
                }}
                className="w-full text-center text-xs font-bold underline"
              >
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "New here? Create account"}
              </button>
            )}

            {mode === "reset" && (
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                  setMessage(null);
                }}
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
      <Suspense
        fallback={
          <main className="mx-auto max-w-md px-4 py-16">
            <div className="nb-card rounded-[20px] bg-white p-8 text-center font-bold">
              Loading sign-in...
            </div>
          </main>
        }
      >
        <LoginForm />
      </Suspense>
      <Footer />
    </div>
  );
}
