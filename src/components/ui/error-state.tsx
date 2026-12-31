"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, RefreshCw } from "lucide-react";
import type { ApiError } from "@/lib/api-fetch";

export interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  signInHref?: string;
  referenceId?: string;
  variant?: "owner" | "admin";
  className?: string;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  signInHref,
  referenceId,
  variant = "owner",
  className = "",
}: ErrorStateProps) {
  const isAdmin = variant === "admin";

  return (
    <div
      role="alert"
      className={
        isAdmin
          ? `rounded-[12px] border border-[#F5C6C6] bg-white p-6 text-left shadow-[0_1px_2px_rgba(17,17,17,0.04)] ${className}`
          : `rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 text-center shadow-[4px_4px_0_#111] sm:p-8 ${className}`
      }
    >
      <div
        className={
          isAdmin
            ? "flex items-start gap-3"
            : "flex flex-col items-center gap-2"
        }
      >
        <AlertCircle
          className={
            isAdmin
              ? "mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]"
              : "h-6 w-6 text-[#B91C1C]"
          }
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2
            className={
              isAdmin
                ? "font-display text-xl text-[#B91C1C]"
                : "font-display text-2xl text-[#12372A]"
            }
          >
            {title}
          </h2>
          <p
            className={
              isAdmin
                ? "mt-1 text-sm text-[#111]/75"
                : "mx-auto mt-2 max-w-md text-sm font-medium text-[#111]/75"
            }
          >
            {message}
          </p>
          {referenceId && (
            <p className="mt-2 font-mono text-xs text-[#111]/55">
              Reference: {referenceId}
            </p>
          )}
          {(onRetry || signInHref) && (
            <div
              className={
                isAdmin
                  ? "mt-4 flex flex-wrap gap-2.5"
                  : "mt-5 flex flex-wrap justify-center gap-3"
              }
            >
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className={
                    isAdmin
                      ? "inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[#12372A] bg-[#12372A] px-4 text-xs font-semibold text-[#FFF6E5] hover:bg-[#174636] cursor-pointer"
                      : "nb-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FF6B35] px-5 py-2 text-sm font-bold text-[#111]"
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{retryLabel}</span>
                </button>
              )}
              {signInHref && (
                <Link
                  href={signInHref}
                  className={
                    isAdmin
                      ? "inline-flex min-h-[38px] items-center rounded-[10px] border border-[#E5DDD0] bg-white px-4 text-xs font-semibold text-[#111] hover:bg-[#FAF6EE]"
                      : "nb-btn inline-flex min-h-[44px] items-center bg-[#FFF6E5] px-5 py-2 text-sm font-bold text-[#111]"
                  }
                >
                  Sign in
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SessionIssueBanner({
  mode,
  onRetry,
  retrying = false,
  signInHref = "/login",
  variant = "owner",
}: {
  mode: "transient" | "expired";
  onRetry?: () => void;
  retrying?: boolean;
  signInHref?: string;
  variant?: "owner" | "admin";
}) {
  const router = useRouter();
  const isAdmin = variant === "admin";
  const message =
    mode === "expired"
      ? "Your session expired. Sign in again to continue."
      : "We couldn't verify your session. Check your connection.";

  return (
    <div
      role="alert"
      className={
        isAdmin
          ? "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#F5C6C6] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
          : "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFE27A] px-4 py-3 text-sm font-bold text-[#111] shadow-[3px_3px_0_#111]"
      }
    >
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => (onRetry ? onRetry() : router.refresh())}
          disabled={retrying}
          className={
            isAdmin
              ? "inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[#111]/20 bg-white px-3 text-xs font-semibold text-[#111] hover:bg-[#FAF6EE] disabled:opacity-50 cursor-pointer"
              : "inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border-[2px] border-[#111] bg-white px-3.5 text-xs font-bold text-[#111] hover:bg-[#FFF6E5] disabled:opacity-50 cursor-pointer"
          }
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{retrying ? "Retrying..." : "Retry"}</span>
        </button>
        {mode === "expired" && (
          <Link
            href={signInHref}
            className={
              isAdmin
                ? "inline-flex min-h-[34px] items-center rounded-[8px] bg-[#12372A] px-3 text-xs font-semibold text-[#FFF6E5] hover:bg-[#174636]"
                : "inline-flex min-h-[38px] items-center rounded-[10px] border-[2px] border-[#111] bg-[#FF6B35] px-3.5 text-xs font-bold text-[#111] hover:bg-[#ff7b4d]"
            }
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );
}

export function toastApiError(
  showToast: (message: string, variant?: "success" | "error" | "info") => void,
  error: ApiError | string | null | undefined,
  fallback = "Something went wrong. Please try again."
) {
  if (!error) {
    showToast(fallback, "error");
    return;
  }
  if (typeof error === "string") {
    showToast(error || fallback, "error");
    return;
  }
  showToast(error.message || fallback, "error");
}
