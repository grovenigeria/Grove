"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

function SkelBlock({
  tone = "cream",
  className = "",
}: {
  tone?: "cream" | "sage";
  className?: string;
}) {
  const bg = tone === "sage" ? "bg-[#9DBF9E]/45" : "bg-[#FFF6E5]";
  return (
    <div
      aria-hidden="true"
      className={`grove-shimmer rounded-[14px] border-[2px] border-[#111] ${bg} ${className}`}
    />
  );
}

export function DashboardSkeletonBody() {
  return (
    <LoadTimeoutGuard label="your dashboard">
      <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard">
        {/* Tree Preview Card */}
        <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111] sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <SkelBlock tone="sage" className="h-6 w-32 rounded-full" />
                <SkelBlock tone="cream" className="h-6 w-28 rounded-full" />
              </div>
              <SkelBlock tone="cream" className="h-9 w-56 sm:w-72" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <SkelBlock tone="cream" className="h-[46px] w-full sm:w-24" />
              <SkelBlock tone="cream" className="h-[46px] w-full sm:w-20" />
              <SkelBlock tone="sage" className="col-span-2 h-[46px] w-full sm:col-span-1 sm:w-36" />
            </div>
          </div>
        </section>

        {/* Two Stat Cards: Boxes received & Balance */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className="rounded-[18px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 shadow-[3px_3px_0_#111] sm:p-5">
            <SkelBlock tone="cream" className="h-3.5 w-24 rounded-md" />
            <SkelBlock tone="sage" className="mt-3 h-8 w-20" />
          </div>
          <div className="rounded-[18px] border-[2px] border-[#111] bg-[#7BD389]/45 p-4 shadow-[3px_3px_0_#111] sm:p-5">
            <SkelBlock tone="sage" className="h-3.5 w-20 rounded-md" />
            <SkelBlock tone="cream" className="mt-3 h-8 w-28" />
          </div>
        </section>

        {/* Recent Gifts Card */}
        <section className="rounded-[20px] border-[2px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <SkelBlock tone="cream" className="h-7 w-36" />
          <div className="mt-4 space-y-2.5">
            <SkelBlock tone="cream" className="h-14 w-full" />
            <SkelBlock tone="sage" className="h-14 w-full" />
            <SkelBlock tone="cream" className="h-14 w-full" />
          </div>
        </section>

        {/* Payout & Owner Controls Card */}
        <section className="rounded-[20px] border-[2px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <SkelBlock tone="sage" className="h-5 w-24 rounded-full" />
              <SkelBlock tone="cream" className="h-7 w-48" />
            </div>
            <div className="flex gap-2">
              <SkelBlock tone="cream" className="h-11 w-28" />
              <SkelBlock tone="sage" className="h-11 w-32" />
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 sm:grid-cols-2">
            <SkelBlock tone="cream" className="h-11 w-full" />
            <SkelBlock tone="cream" className="h-11 w-full" />
            <SkelBlock tone="sage" className="h-11 w-full sm:col-span-2" />
          </div>
        </section>
      </div>
    </LoadTimeoutGuard>
  );
}

export function OwnerPanelSkeleton({ onRetry }: { onRetry?: () => void }) {
  return (
    <LoadTimeoutGuard label="owner controls" onRetry={onRetry}>
      <section
        aria-busy="true"
        aria-label="Loading tree owner controls"
        className="nb-card space-y-6 rounded-[20px] bg-white p-4 text-[#111] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <SkelBlock tone="sage" className="h-5 w-24 rounded-full" />
            <SkelBlock tone="cream" className="h-7 w-48" />
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <SkelBlock tone="cream" className="h-11 w-full sm:w-32" />
            <SkelBlock tone="sage" className="h-11 w-full sm:w-36" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
            <SkelBlock tone="cream" className="h-3.5 w-24 rounded-md" />
            <SkelBlock tone="sage" className="mt-2.5 h-7 w-16" />
          </div>
          <div className="rounded-[16px] border-[2px] border-[#111] bg-[#7BD389]/45 p-4">
            <SkelBlock tone="sage" className="h-3.5 w-20 rounded-md" />
            <SkelBlock tone="cream" className="mt-2.5 h-7 w-24" />
          </div>
        </div>

        <div className="space-y-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
          <SkelBlock tone="cream" className="h-6 w-40" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SkelBlock tone="cream" className="h-11 w-full" />
            <SkelBlock tone="cream" className="h-11 w-full" />
            <SkelBlock tone="sage" className="h-11 w-full sm:col-span-2" />
          </div>
        </div>
      </section>
    </LoadTimeoutGuard>
  );
}

export function NewTreeSkeletonBody() {
  return (
    <LoadTimeoutGuard label="tree setup">
      <div className="mx-auto max-w-2xl space-y-6" aria-busy="true" aria-label="Loading tree form">
        <div className="space-y-2">
          <SkelBlock tone="sage" className="h-10 w-60" />
          <SkelBlock tone="cream" className="h-4 w-72" />
        </div>

        <div className="nb-card space-y-6 rounded-[20px] bg-white p-5 sm:p-6">
          <div className="space-y-2.5">
            <SkelBlock tone="cream" className="h-4 w-36" />
            <div className="flex flex-wrap gap-2">
              <SkelBlock tone="sage" className="h-10 w-28" />
              <SkelBlock tone="cream" className="h-10 w-32" />
              <SkelBlock tone="cream" className="h-10 w-24" />
              <SkelBlock tone="cream" className="h-10 w-24" />
            </div>
          </div>

          <SkelBlock tone="cream" className="h-12 w-full" />
          <SkelBlock tone="cream" className="h-12 w-full" />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SkelBlock tone="sage" className="h-24 w-full" />
            <SkelBlock tone="cream" className="h-24 w-full" />
            <SkelBlock tone="cream" className="h-24 w-full" />
          </div>

          <SkelBlock tone="sage" className="h-[52px] w-full" />
        </div>
      </div>
    </LoadTimeoutGuard>
  );
}

export function PublicTreeSkeleton() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12" aria-busy="true" aria-label="Loading gift tree">
      <LoadTimeoutGuard label="this gift tree" showDemoLink>
        <div className="space-y-6">
          <div className="rounded-[24px] border-[2.5px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-2">
                <SkelBlock tone="sage" className="h-6 w-32 rounded-full" />
                <SkelBlock tone="cream" className="h-8 w-56 sm:w-72" />
              </div>
              <SkelBlock tone="cream" className="h-9 w-28 rounded-full" />
            </div>

            <SkelBlock tone="sage" className="mt-5 h-[360px] w-full rounded-[20px] sm:h-[440px]" />

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SkelBlock tone="cream" className="h-12 w-full" />
              <SkelBlock tone="sage" className="h-12 w-full" />
            </div>
          </div>

          <div className="rounded-[20px] border-[2px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
            <SkelBlock tone="cream" className="h-6 w-40" />
            <div className="mt-4 space-y-2.5">
              <SkelBlock tone="cream" className="h-14 w-full" />
              <SkelBlock tone="sage" className="h-14 w-full" />
            </div>
          </div>
        </div>
      </LoadTimeoutGuard>
    </main>
  );
}

export function LeaderboardSkeleton({ onRetry }: { onRetry?: () => void }) {
  return (
    <LoadTimeoutGuard label="the leaderboard" onRetry={onRetry}>
      <div className="mt-8 grid gap-6 lg:grid-cols-2" aria-busy="true" aria-label="Loading leaderboard">
        {[0, 1].map((col) => (
          <section
            key={col}
            className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]"
          >
            <SkelBlock tone={col === 0 ? "sage" : "cream"} className="h-7 w-44" />
            <div className="mt-4 space-y-2.5">
              <SkelBlock tone="cream" className="h-11 w-full" />
              <SkelBlock tone="sage" className="h-11 w-full" />
              <SkelBlock tone="cream" className="h-11 w-full" />
              <SkelBlock tone="sage" className="h-11 w-full" />
              <SkelBlock tone="cream" className="h-11 w-full" />
            </div>
          </section>
        ))}
      </div>
    </LoadTimeoutGuard>
  );
}
