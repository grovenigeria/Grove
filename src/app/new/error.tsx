"use client";

import { AppShell } from "@/components/AppShell";
import { RouteErrorBoundary } from "@/components/ui/route-error-boundary";

export default function NewTreeError({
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
        title="Could not load tree setup"
        message="We couldn't load the page builder right now. Try again or return home."
        homeHref="/"
      />
    </AppShell>
  );
}
