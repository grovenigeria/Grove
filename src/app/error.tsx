"use client";

import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RouteErrorBoundary } from "@/components/ui/route-error-boundary";

export default function AppError({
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
        title="Something shook the branch."
        message="An unexpected error occurred on our side. Try again or head back home."
      />
      <Footer />
    </div>
  );
}
