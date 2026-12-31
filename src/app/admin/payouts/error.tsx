"use client";

import { RouteErrorBoundary } from "@/components/ui/route-error-boundary";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorBoundary
      error={error}
      reset={reset}
      variant="admin"
      title="Could not load admin view"
      message="An unexpected error occurred loading this admin section. Try again or return to the overview."
      homeHref="/admin"
      homeLabel="Back to admin overview"
    />
  );
}