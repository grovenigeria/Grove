"use client";

import { AppShell } from "@/components/AppShell";
import { RouteErrorBoundary } from "@/components/ui/route-error-boundary";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AppShell>
      <RouteErrorBoundary
        error={error}
        reset={reset}
        title="Could not load your dashboard"
        message="Your trees and payouts are safe. Try again or return home."
        homeHref="/"
      />
    </AppShell>
  );
}
