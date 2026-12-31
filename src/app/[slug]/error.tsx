"use client";

import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RouteErrorBoundary } from "@/components/ui/route-error-boundary";

export default function PublicTreeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <RouteErrorBoundary
        error={error}
        reset={reset}
        title="Could not load this Grove page"
        message="Something went wrong while loading this page. Try again or return home."
        homeHref="/"
      />
      <Footer />
    </div>
  );
}
