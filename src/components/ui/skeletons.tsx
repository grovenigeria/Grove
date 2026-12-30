"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Skeleton } from "./skeleton";

interface LoadTimeoutGuardProps {
  children: ReactNode;
  timeoutMs?: number;
  onRetry?: () => void;
  showDemoLink?: boolean;
  label?: string;
}

export function LoadTimeoutGuard({
  children,
  timeoutMs = 8000,
  onRetry,
  showDemoLink = false,
  label = "this page",
}: LoadTimeoutGuardProps) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), timeoutMs);
    return () => clearTimeout(id);
  }, [timeoutMs]);

  if (timedOut) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 text-center shadow-[4px_4px_0_#111] sm:p-8"
      >
        <h2 className="font-display text-2xl text-[#12372A]">
          Taking longer than usual
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm font-medium text-[#111]/75">
          We couldn&apos;t finish loading {label} yet. Check your connection and try again.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setTimedOut(false);
              if (onRetry) {
                onRetry();
              } else {
                router.refresh();
              }
            }}
            className="nb-btn min-h-[44px] bg-[#FF6B35] px-5 py-2.5 text-sm font-bold text-[#111]"
          >
            Retry
          </button>
          {showDemoLink && (
            <Link
              href="/demo"
              className="nb-btn inline-flex min-h-[44px] items-center bg-[#FFF6E5] px-5 py-2.5 text-sm font-bold text-[#111]"
            >
              Open Live Demo
            </Link>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function LoadErrorCard({
  title = "Something went wrong",
  message = "We couldn't load this data right now. Please try again.",
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const router = useRouter();
  return (
    <div
      role="alert"
      className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 text-center shadow-[4px_4px_0_#111] sm:p-8"
    >
      <h2 className="font-display text-2xl text-[#12372A]">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm font-medium text-[#111]/75">{message}</p>
      <button
        type="button"
        onClick={() => (onRetry ? onRetry() : router.refresh())}
        className="nb-btn mt-5 min-h-[44px] bg-[#FF6B35] px-5 py-2.5 text-sm font-bold text-[#111]"
      >
        Retry
      </button>
    </div>
  );
}

export function DashboardSkeletonBody() {
  return (
    <LoadTimeoutGuard label="your dashboard">
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading dashboard"
        className="space-y-6"
      >
        <span className="sr-only">Loading dashboard</span>

        {/* Header: Title, chips, Copy / Share / View public tree */}
        <header className="flex flex-col gap-4 rounded-[16px] border-[2px] border-[#111] bg-white p-5 shadow-[3px_3px_0_#111] lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton variant="block" className="h-6 w-28 rounded-full" />
              <Skeleton variant="block" className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton variant="line" className="h-8 w-56 sm:w-72" />
            <Skeleton variant="line" className="h-4 w-40" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:shrink-0">
            <Skeleton variant="button" className="w-full sm:w-28" />
            <Skeleton variant="button" className="w-full sm:w-24" />
            <Skeleton variant="button" className="col-span-2 w-full sm:col-span-1 sm:w-40" />
          </div>
        </header>

        {/* Desktop Tab Bar */}
        <div className="hidden md:flex items-center gap-2 rounded-[16px] border-[2px] border-[#111] bg-white p-1.5 shadow-[3px_3px_0_#111]">
          <Skeleton variant="button" className="h-10 min-h-[40px] w-24 rounded-[10px]" />
          <Skeleton variant="button" className="h-10 min-h-[40px] w-20 rounded-[10px]" />
          <Skeleton variant="button" className="h-10 min-h-[40px] w-24 rounded-[10px]" />
          <Skeleton variant="button" className="h-10 min-h-[40px] w-24 rounded-[10px]" />
        </div>

        {/* Two-column layout matching DashboardClient */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          {/* Left column */}
          <div className="min-w-0 space-y-6">
            {/* Hero stage card */}
            <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-5 shadow-[3px_3px_0_#111] sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <Skeleton variant="block" className="mx-auto h-44 w-44 shrink-0 sm:mx-0 sm:h-40 sm:w-40" />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton variant="line" className="h-5 w-24" />
                    <Skeleton variant="line" className="h-4 w-16" />
                  </div>
                  <Skeleton variant="line" className="h-7 w-44" />
                  <Skeleton variant="block" className="h-3.5 w-full rounded-full" />
                  <Skeleton variant="line" className="h-4 w-52" />
                </div>
              </div>
            </section>

            {/* Stat strip */}
            <section className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-[16px] border-[2px] border-[#111] bg-white p-4 shadow-[3px_3px_0_#111]"
                >
                  <Skeleton variant="line" className="h-3.5 w-20" />
                  <Skeleton variant="line" className="mt-2.5 h-7 w-16" />
                </div>
              ))}
            </section>

            {/* Recent gifts list (row skeletons matching real row height) */}
            <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-5 shadow-[3px_3px_0_#111]">
              <Skeleton variant="line" className="h-6 w-36" />
              <div className="mt-4 space-y-2.5">
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className="flex items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-[#111]/25 bg-[#FFF6E5]/60 p-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton variant="line" className="h-4 w-36" />
                      <Skeleton variant="line" className="h-3.5 w-52 max-w-full" />
                    </div>
                    <Skeleton variant="line" className="h-5 w-16 shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right column (sticky sidebar) */}
          <aside className="space-y-5">
            {/* Payout card */}
            <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-5 shadow-[3px_3px_0_#111] space-y-4">
              <Skeleton variant="line" className="h-4 w-24" />
              <Skeleton variant="line" className="h-8 w-32" />
              <Skeleton variant="button" className="w-full" />
              <Skeleton variant="line" className="h-3.5 w-44" />
            </section>

            {/* Share card */}
            <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-5 shadow-[3px_3px_0_#111] space-y-3">
              <Skeleton variant="line" className="h-5 w-28" />
              <Skeleton variant="block" className="h-10 w-full" />
              <div className="grid grid-cols-2 gap-2">
                <Skeleton variant="button" className="w-full" />
                <Skeleton variant="button" className="w-full" />
              </div>
            </section>

            {/* First-steps checklist */}
            <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-5 shadow-[3px_3px_0_#111] space-y-3">
              <Skeleton variant="line" className="h-5 w-32" />
              <Skeleton variant="block" className="h-11 w-full" />
              <Skeleton variant="block" className="h-11 w-full" />
              <Skeleton variant="block" className="h-11 w-full" />
            </section>
          </aside>
        </div>
      </div>
    </LoadTimeoutGuard>
  );
}

export function OwnerPanelSkeleton({ onRetry }: { onRetry?: () => void }) {
  return (
    <LoadTimeoutGuard label="owner controls" onRetry={onRetry}>
      <section
        role="status"
        aria-busy="true"
        aria-label="Loading tree owner controls"
        className="space-y-6 rounded-[16px] border-[2px] border-[#111] bg-white p-5 text-[#111] shadow-[3px_3px_0_#111] sm:p-6"
      >
        <span className="sr-only">Loading owner controls</span>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton variant="block" className="h-5 w-24 rounded-full" />
            <Skeleton variant="line" className="h-7 w-48" />
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <Skeleton variant="button" className="w-full sm:w-32" />
            <Skeleton variant="button" className="w-full sm:w-36" />
          </div>
        </div>

        {/* Cover (3:1) & Avatar (circle) slots */}
        <div className="grid gap-4 border-t border-[#111]/10 pt-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3.5">
            <Skeleton variant="line" className="h-3.5 w-32" />
            <Skeleton variant="block" className="aspect-[3/1] w-full rounded-[12px]" />
          </div>
          <div className="space-y-2 rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3.5">
            <Skeleton variant="line" className="h-3.5 w-32" />
            <Skeleton variant="circle" className="h-20 w-20" />
          </div>
        </div>

        {/* Gift / Payout row skeletons */}
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-[#111]/25 bg-[#FFF6E5]/60 p-3.5"
            >
              <div className="flex-1 space-y-2">
                <Skeleton variant="line" className="h-4 w-40" />
                <Skeleton variant="line" className="h-3.5 w-56 max-w-full" />
              </div>
              <Skeleton variant="button" className="h-9 min-h-[36px] w-20" />
            </div>
          ))}
        </div>
      </section>
    </LoadTimeoutGuard>
  );
}

export function NewTreeSkeletonBody() {
  return (
    <LoadTimeoutGuard label="tree setup">
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading tree form"
        className="mx-auto max-w-2xl space-y-6"
      >
        <span className="sr-only">Loading tree form</span>
        <div className="space-y-2">
          <Skeleton variant="line" className="h-9 w-60" />
          <Skeleton variant="line" className="h-4 w-72 max-w-full" />
        </div>

        <div className="space-y-5 rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111] sm:p-6">
          {/* Kind cards (Gifts / Support / Fundraiser) */}
          <div className="space-y-2">
            <Skeleton variant="line" className="h-4 w-32" />
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Skeleton variant="block" className="h-20 w-full" />
              <Skeleton variant="block" className="h-20 w-full" />
              <Skeleton variant="block" className="h-20 w-full" />
            </div>
          </div>

          {/* Page title */}
          <div className="space-y-1.5">
            <Skeleton variant="line" className="h-4 w-24" />
            <Skeleton variant="block" className="h-12 w-full" />
          </div>

          {/* Short description */}
          <div className="space-y-1.5">
            <Skeleton variant="line" className="h-4 w-36" />
            <Skeleton variant="block" className="h-24 w-full" />
          </div>

          {/* Item name & Price */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Skeleton variant="line" className="h-4 w-24" />
              <Skeleton variant="block" className="h-12 w-full" />
            </div>
            <div className="space-y-1.5">
              <Skeleton variant="line" className="h-4 w-28" />
              <Skeleton variant="block" className="h-12 w-full" />
            </div>
          </div>

          {/* Collapsed More options row */}
          <Skeleton variant="block" className="h-12 w-full" />

          {/* Submit button */}
          <Skeleton variant="button" className="h-[52px] w-full" />
        </div>
      </div>
    </LoadTimeoutGuard>
  );
}

export function PublicTreeSkeleton() {
  return (
    <main
      role="status"
      aria-busy="true"
      aria-label="Loading gift tree"
      className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10"
    >
      <span className="sr-only">Loading tree page</span>
      <LoadTimeoutGuard label="this tree" showDemoLink>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)] lg:items-start">
          {/* Left column: Cover (3:1) + Avatar + Title + Stage */}
          <div className="min-w-0 space-y-6">
            <section className="overflow-hidden rounded-[20px] border-[2.5px] border-[#111] bg-white shadow-[4px_4px_0_#111]">
              <Skeleton variant="block" className="aspect-[3/1] w-full rounded-none border-0 border-b-[2px] border-[#111]" />
              <div className="relative px-5 pb-5 pt-3 sm:px-6">
                <div className="-mt-11 mb-3 flex items-end justify-between gap-3">
                  <Skeleton variant="circle" className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
                  <Skeleton variant="button" className="h-9 min-h-[36px] w-28" />
                </div>
                <Skeleton variant="line" className="h-8 w-64 max-w-full" />
                <Skeleton variant="line" className="mt-2 h-4 w-44" />
              </div>
            </section>

            <section className="overflow-hidden rounded-[20px] border-[2.5px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111] sm:p-5">
              <Skeleton variant="block" className="aspect-[4/5] w-full rounded-[16px] lg:aspect-[4/3]" />
            </section>
          </div>

          {/* Right column: Description, Goal bar, Share + CTA buttons, Share panel */}
          <aside className="space-y-5 lg:sticky lg:top-24">
            <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111] space-y-4">
              <Skeleton variant="line" className="h-5 w-32" />
              <div className="space-y-2">
                <Skeleton variant="line" className="h-4 w-full" />
                <Skeleton variant="line" className="h-4 w-5/6" />
              </div>
              <div className="space-y-2 pt-1">
                <Skeleton variant="line" className="h-4 w-40" />
                <Skeleton variant="block" className="h-3.5 w-full rounded-full" />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Skeleton variant="button" className="h-[52px] w-full" />
                <Skeleton variant="button" className="h-[52px] w-full" />
              </div>
            </section>

            <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111] space-y-3">
              <Skeleton variant="line" className="h-5 w-36" />
              <Skeleton variant="block" className="h-11 w-full" />
              <div className="grid grid-cols-2 gap-2.5">
                <Skeleton variant="button" className="w-full" />
                <Skeleton variant="button" className="w-full" />
              </div>
            </section>
          </aside>
        </div>
      </LoadTimeoutGuard>
    </main>
  );
}

export function LeaderboardSkeleton({ onRetry }: { onRetry?: () => void }) {
  return (
    <LoadTimeoutGuard label="the leaderboard" onRetry={onRetry}>
      <section
        role="status"
        aria-busy="true"
        aria-label="Loading leaderboard"
        className="mt-8 rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]"
      >
        <span className="sr-only">Loading leaderboard</span>
        <Skeleton variant="line" className="h-7 w-44" />
        <div className="mt-4 space-y-2.5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div
              key={i}
              className="flex h-14 items-center justify-between gap-3 rounded-[14px] border-[2px] border-[#111]/20 bg-[#FFF6E5]/60 px-4"
            >
              <div className="flex items-center gap-3">
                <Skeleton variant="circle" className="h-7 w-7" />
                <Skeleton variant="line" className="h-4 w-40 sm:w-56" />
              </div>
              <Skeleton variant="line" className="h-5 w-20" />
            </div>
          ))}
        </div>
      </section>
    </LoadTimeoutGuard>
  );
}

export function DropGiftModalSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading contribution form"
      className="space-y-5"
    >
      <span className="sr-only">Loading contribution form</span>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <Skeleton variant="line" className="h-4 w-36" />
          <Skeleton variant="line" className="h-3.5 w-20" />
        </div>
        <Skeleton variant="block" className="h-20 w-full" />
        <div className="flex flex-wrap gap-2">
          <Skeleton variant="button" className="h-9 min-h-[36px] w-24" />
          <Skeleton variant="button" className="h-9 min-h-[36px] w-24" />
          <Skeleton variant="button" className="h-9 min-h-[36px] w-24" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Skeleton variant="line" className="h-4 w-28" />
        <Skeleton variant="block" className="h-11 w-full" />
      </div>

      <div className="space-y-1.5">
        <Skeleton variant="line" className="h-4 w-32" />
        <Skeleton variant="block" className="h-20 w-full" />
      </div>

      <Skeleton variant="block" className="h-28 w-full" />
    </div>
  );
}
