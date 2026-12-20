"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 py-20 text-center space-y-6">
        <div className="flex justify-center">
          <Logo variant="color" size="sm" />
        </div>
        <h1 className="font-display text-4xl sm:text-5xl">
          Something shook the branch.
        </h1>
        <p className="text-base font-medium text-[#111]/80">
          An unexpected error occurred on our side. Try refreshing or head back home.
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-6 text-base font-bold text-[#111]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-white px-6 text-base font-bold text-[#111]"
          >
            Back home
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
