"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ErrorState } from "@/components/ui/error-state";

function makeRefId(digest?: string): string {
  if (digest && digest.trim()) return digest.trim().slice(0, 12);
  return Math.random().toString(36).slice(2, 8);
}

export function RouteErrorBoundary({
  error,
  reset,
  title = "Something went wrong",
  message = "We hit an unexpected issue loading this page. Your data is safe — try again or head back home.",
  homeHref = "/",
  homeLabel = "Back home",
  variant = "owner",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  message?: string;
  homeHref?: string;
  homeLabel?: string;
  variant?: "owner" | "admin";
}) {
  const [refId] = useState(() => makeRefId(error?.digest));

  useEffect(() => {
    try {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: "error",
          event: "ui.route_error",
          refId,
          digest: error?.digest ?? null,
          name: error?.name ?? "Error",
          ...(process.env.NODE_ENV !== "production"
            ? { message: error?.message ?? null, stack: error?.stack ?? null }
            : {}),
        })
      );
    } catch {
      // Ignore logging errors
    }
  }, [error, refId]);

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <ErrorState
        variant={variant}
        title={title}
        message={message}
        referenceId={refId}
        onRetry={reset}
      />
      <div className="mt-4 text-center">
        <Link
          href={homeHref}
          className="text-xs font-bold text-[#12372A] underline hover:opacity-80"
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
