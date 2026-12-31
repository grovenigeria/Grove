"use client";

import { useState } from "react";
import { TurnstileWidget } from "./TurnstileWidget";
import { ButtonSpinner } from "./ui/skeleton";

export function ReportTreeModal({
  treeId,
  treeTitle,
  isOpen,
  onClose,
}: {
  treeId: string;
  treeTitle: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<
    "impersonation" | "scam_or_fraud" | "harassment" | "inappropriate_content" | "other"
  >("impersonation");
  const [details, setDetails] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleClose() {
    setError(null);
    setDone(false);
    setTurnstileToken("");
    setTurnstileResetKey((k) => k + 1);
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (turnstileEnabled && !turnstileToken) {
      setError("Please complete the security check and try again.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          treeId,
          reason,
          details: details.trim() || undefined,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not submit report.");
      } else {
        setDone(true);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
      setSubmitting(false);
    }
  }

  const awaitingTurnstile = turnstileEnabled && !turnstileToken;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111]/60 p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-tree-title"
        className="scroll-neat max-h-[92vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 text-[#111] shadow-[4px_4px_0_#111]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="report-tree-title" className="font-display text-2xl">
            Report this tree
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close report modal"
            className="flex h-9 w-9 items-center justify-center rounded-[12px] border-[2px] border-[#111] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {done ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm font-medium text-[#111]/80">
              Thank you. Our trust & safety team has received your report for{" "}
              <strong>{treeTitle}</strong>.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="nb-btn min-h-[48px] w-full bg-[#7BD389] px-4 py-2 text-sm font-bold text-[#111]"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="report-reason" className="mb-1.5 block text-xs font-bold uppercase">
                Reason
              </label>
              <select
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as typeof reason)}
                className="nb-input w-full px-3 py-2.5 text-sm font-medium"
              >
                <option value="impersonation">Impersonating someone else</option>
                <option value="scam_or_fraud">Scam or misleading claim</option>
                <option value="harassment">Harassment or abuse</option>
                <option value="inappropriate_content">Inappropriate content</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="report-details" className="mb-1.5 block text-xs font-bold uppercase">
                Details (optional)
              </label>
              <textarea
                id="report-details"
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Tell us what looks wrong..."
                className="nb-input w-full px-3 py-2 text-sm"
              />
            </div>

            <TurnstileWidget
              onVerify={(token) => {
                setTurnstileToken(token);
                if (token) setError(null);
              }}
              onExpire={() => setError("Security check expired, please try again.")}
              onError={() => setError("Security check expired, please try again.")}
              size="flexible"
              resetKey={turnstileResetKey}
            />

            {error && (
              <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-2.5 text-xs font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || awaitingTurnstile}
              className="nb-btn flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#FF6B35] px-4 py-2.5 text-sm font-bold text-[#111]"
            >
              {(submitting || awaitingTurnstile) && <ButtonSpinner />}
              <span>
                {submitting
                  ? "Submitting..."
                  : awaitingTurnstile
                    ? "Verifying..."
                    : "Submit report"}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
