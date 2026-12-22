"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function LoginError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="nb-card rounded-[20px] bg-white p-6 text-center sm:p-8">
          <h1 className="font-display text-2xl text-[#12372A]">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm font-medium text-[#111]/75">
            We couldn&apos;t load the sign-in form right now. Please try again.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="nb-btn bg-[#FF6B35] px-5 py-2.5 text-sm font-bold text-[#111]"
            >
              Try again
            </button>
            <Link
              href="/"
              className="nb-btn bg-[#FFF6E5] px-5 py-2.5 text-sm font-bold text-[#111]"
            >
              Go home
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
