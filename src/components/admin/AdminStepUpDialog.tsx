"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AdminButton } from "@/components/admin/ui";

function mapOtpError(codeOrMessage: string): string {
  const lower = codeOrMessage.toLowerCase();
  if (lower.includes("otp_expired") || lower.includes("expired")) {
    return "That code has expired. Request a new one.";
  }
  if (lower.includes("invalid") || lower.includes("token")) {
    return "That code isn't right.";
  }
  if (lower.includes("rate") || lower.includes("too many")) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  return "Something went wrong. Please try again.";
}

export function AdminStepUpDialog({
  open,
  adminEmail,
  onClose,
  onVerified,
}: {
  open: boolean;
  adminEmail: string;
  onClose: () => void;
  onVerified: () => void;
}) {
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const verifyingRef = useRef(false);
  const sentOnOpenRef = useRef(false);

  async function sendCode() {
    if (!adminEmail || sending || cooldown > 0) return;
    setSending(true);
    setError(null);
    try {
      const supabase = createClient();
      if (!supabase) {
        setError("Authentication client unavailable.");
        return;
      }
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: adminEmail,
        options: { shouldCreateUser: false },
      });
      if (otpErr) {
        setError(mapOtpError(otpErr.code || otpErr.message));
        return;
      }
      setCodeSent(true);
      setCooldown(60);
    } catch {
      setError("Could not send verification code. Please try again.");
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    if (!open || sentOnOpenRef.current || !adminEmail) return;
    sentOnOpenRef.current = true;
    queueMicrotask(() => {
      void sendCode();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, adminEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function submitCode(rawCode: string) {
    const clean = rawCode.replace(/\D/g, "").slice(0, 6);
    if (clean.length !== 6 || verifyingRef.current) return;

    verifyingRef.current = true;
    setVerifying(true);
    setError(null);

    try {
      const supabase = createClient();
      if (!supabase) {
        setError("Authentication client unavailable.");
        verifyingRef.current = false;
        setVerifying(false);
        return;
      }

      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: adminEmail,
        token: clean,
        type: "email",
      });

      if (verifyErr) {
        setError(mapOtpError(verifyErr.code || verifyErr.message));
        verifyingRef.current = false;
        setVerifying(false);
        return;
      }

      await supabase.auth.refreshSession();
      onVerified();
    } catch {
      setError("Something went wrong. Please try again.");
      verifyingRef.current = false;
      setVerifying(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-stepup-title"
    >
      <div className="w-full max-w-md rounded-[12px] border border-[#E5DDD0] bg-white p-6 shadow-[0_12px_32px_rgba(17,17,17,0.16)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E5DDD0] bg-[#ECF8EF] text-[#12372A]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="admin-stepup-title"
                className="font-display text-xl text-[#12372A]"
              >
                Verify it&apos;s you
              </h2>
              <p className="text-xs text-[#111]/60">
                Required for sensitive admin actions
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close verification dialog"
            onClick={onClose}
            disabled={verifying}
            className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[#111]/55 hover:bg-[#FAF6EE] hover:text-[#111] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] px-3.5 py-2.5 text-xs text-[#111]/75">
          <div className="flex items-center gap-2 font-medium">
            <Mail className="h-3.5 w-3.5 shrink-0 text-[#12372A]" aria-hidden="true" />
            <span>
              {sending
                ? `Sending a 6-digit code to ${adminEmail}…`
                : codeSent
                  ? `We emailed a 6-digit code to ${adminEmail}.`
                  : `Enter the 6-digit code sent to ${adminEmail}.`}
            </span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCode(code);
          }}
          className="mt-4 space-y-4"
        >
          <div>
            <label
              htmlFor="admin-stepup-code"
              className="mb-1.5 block text-xs font-semibold text-[#111]/80"
            >
              6-digit verification code
            </label>
            <input
              id="admin-stepup-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              disabled={verifying}
              value={code}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(digits);
                if (digits.length === 6) {
                  void submitCode(digits);
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                if (pasted.length > 0) {
                  e.preventDefault();
                  setCode(pasted);
                  if (pasted.length === 6) {
                    void submitCode(pasted);
                  }
                }
              }}
              placeholder="000000"
              className="h-12 w-full rounded-[12px] border border-[#E5DDD0] bg-white px-4 text-center font-mono text-xl font-bold tracking-[0.35em] text-[#111] focus:border-[#12372A] focus:outline-none focus:ring-2 focus:ring-[#12372A]/20 disabled:opacity-60"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#F5B8B4] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <AdminButton
              type="button"
              variant="ghost"
              size="sm"
              disabled={sending || verifying || cooldown > 0}
              onClick={() => void sendCode()}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </AdminButton>

            <div className="flex items-center gap-2">
              <AdminButton
                type="button"
                variant="outline"
                size="sm"
                disabled={verifying}
                onClick={onClose}
              >
                Cancel
              </AdminButton>
              <AdminButton
                type="submit"
                variant="primary"
                size="sm"
                loading={verifying}
                disabled={code.length !== 6 || verifying}
              >
                Verify &amp; continue
              </AdminButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
