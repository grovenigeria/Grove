"use client";

import { Suspense, useState } from "react";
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

  const [mode, setMode] = useState<"magic" | "password" | "reset">(
    wantsSignUp ? "password" : "magic"
  );
  const [isSignUp, setIsSignUp] = useState(wantsSignUp);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [failureCount, setFailureCount] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showTurnstile = (mode === "password" && isSignUp) || failureCount >= 3;

  async function handleSubmit(e: React.FormEvent) {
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
      const action =
        mode === "magic"
          ? "magic"
          : mode === "reset"
            ? "reset"
            : isSignUp
              ? "signup"
              : "signin";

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

      if (mode === "magic") {
        await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              redirectTo
            )}`,
          },
        });
        setMessage("If an account is eligible, a magic link has been sent to your inbox.");
      } else if (mode === "reset") {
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
          setMessage("Account created! Check your email to confirm your address before signing in.");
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
            ? "Enter your email to receive a password reset link."
            : "Create trees, track gifts, and request payouts."}
        </p>

        {/* Mode Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("magic");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-[12px] py-2 text-xs font-bold transition-colors ${
              mode === "magic" ? "border-[2px] border-[#111] bg-[#7BD389]" : ""
            }`}
          >
            Magic Link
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
              : mode === "magic"
                ? "Send Magic Link"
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
