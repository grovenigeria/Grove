"use client";

import { useState } from "react";
import { PasswordInput } from "@/components/ui/password-input";
import { createClient } from "@/lib/supabase/client";

export function AccountSecurityCard({ currentEmail }: { currentEmail: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [emailStep, setEmailStep] = useState<"input" | "verify">("input");
  const [emailCode, setEmailCode] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    if (newPassword.length < 10) {
      setPwErr("Use at least 10 characters.");
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setPwLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwErr(error.message);
        return;
      }
      await supabase.auth.signOut({ scope: "others" }).catch(() => {});
      await fetch("/api/auth/password-changed", { method: "POST" }).catch(() => {});
      setNewPassword("");
      setPwMsg("Password updated and other sessions signed out.");
    } finally {
      setPwLoading(false);
    }
  }

  async function handleStartEmailChange(e: React.FormEvent) {
    e.preventDefault();
    setEmailMsg(null);
    setEmailErr(null);
    const supabase = createClient();
    if (!supabase) return;

    setEmailLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
      if (error) {
        setEmailErr(error.message);
        return;
      }
      await fetch("/api/auth/email-change-notice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newEmail: newEmail.trim() }),
      }).catch(() => {});
      setEmailStep("verify");
      setEmailMsg(`Enter the 6-digit code sent to ${newEmail.trim()}.`);
    } finally {
      setEmailLoading(false);
    }
  }

  async function handleVerifyEmailChange(token: string) {
    if (token.length !== 6 || emailLoading) return;
    setEmailErr(null);
    setEmailMsg(null);
    const supabase = createClient();
    if (!supabase) return;

    setEmailLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: newEmail.trim(),
        token,
        type: "email_change",
      });
      if (error) {
        setEmailErr("Incorrect or expired code. Try again.");
        return;
      }
      setEmailStep("input");
      setEmailCode("");
      setNewEmail("");
      setEmailMsg("Email address updated.");
    } finally {
      setEmailLoading(false);
    }
  }

  return (
    <section className="mt-10 rounded-[20px] border-[2.5px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111] sm:p-6">
      <h2 className="font-display text-2xl text-[#12372A]">Account Security</h2>
      <p className="mt-1 break-all text-xs font-medium text-[#111]/70">
        Signed in as <span className="font-bold">{currentEmail}</span>
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <form onSubmit={handleChangePassword} className="min-w-0 space-y-3">
          <label htmlFor="dash-new-pw" className="block text-xs font-bold uppercase">
            Change password (min 10 chars)
          </label>
          <PasswordInput
            id="dash-new-pw"
            autoComplete="new-password"
            minLength={10}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            className="nb-input w-full px-3.5 py-2 text-sm"
          />
          {pwErr && <p className="text-xs font-bold text-[#FF6B35]">{pwErr}</p>}
          {pwMsg && <p className="text-xs font-bold text-[#12372A]">{pwMsg}</p>}
          <button
            type="submit"
            disabled={pwLoading}
            className="nb-btn bg-[#FFF6E5] px-4 py-2 text-xs font-bold text-[#111]"
          >
            {pwLoading ? "Updating..." : "Update password"}
          </button>
        </form>

        {emailStep === "input" ? (
          <form onSubmit={handleStartEmailChange} className="min-w-0 space-y-3">
            <label htmlFor="dash-new-email" className="block text-xs font-bold uppercase">
              Change email address
            </label>
            <input
              id="dash-new-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new-email@example.com"
              className="nb-input w-full px-3.5 py-2 text-sm"
            />
            {emailErr && <p className="text-xs font-bold text-[#FF6B35]">{emailErr}</p>}
            {emailMsg && <p className="text-xs font-bold text-[#12372A]">{emailMsg}</p>}
            <button
              type="submit"
              disabled={emailLoading}
              className="nb-btn bg-[#FFF6E5] px-4 py-2 text-xs font-bold text-[#111]"
            >
              {emailLoading ? "Sending code..." : "Send verification code"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleVerifyEmailChange(emailCode);
            }}
            className="space-y-3"
          >
            <label htmlFor="dash-email-code" className="block text-xs font-bold uppercase">
              6-digit code for {newEmail}
            </label>
            <input
              id="dash-email-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={emailCode}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                setEmailCode(digits);
                if (digits.length === 6) void handleVerifyEmailChange(digits);
              }}
              placeholder="000000"
              className="nb-input w-full px-3.5 py-2 text-center font-bold tracking-[0.35em]"
            />
            {emailErr && <p className="text-xs font-bold text-[#FF6B35]">{emailErr}</p>}
            {emailMsg && <p className="text-xs font-bold text-[#12372A]">{emailMsg}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={emailLoading || emailCode.length !== 6}
                className="nb-btn bg-[#7BD389] px-4 py-2 text-xs font-bold text-[#111]"
              >
                Verify new email
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmailStep("input");
                  setEmailCode("");
                }}
                className="text-xs font-bold underline"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
