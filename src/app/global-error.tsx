"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const refId = error?.digest?.slice(0, 12) || "grove-err";

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FFF6E5] text-[#111] font-sans">
        <main className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111] sm:p-8">
            <h1 className="text-2xl font-bold text-[#12372A]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm font-medium text-[#111]/75">
              An unexpected error occurred on our side. Try again or return home.
            </p>
            <p className="mt-2 font-mono text-xs text-[#111]/55">
              Reference: {refId}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={reset}
                className="min-h-[44px] rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35] px-5 py-2 text-sm font-bold text-[#111] shadow-[3px_3px_0_#111] cursor-pointer"
              >
                Try again
              </button>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] px-5 py-2 text-sm font-bold text-[#111]"
              >
                Back home
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
