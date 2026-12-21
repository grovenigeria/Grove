"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function TreeLoadingFallback() {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), 5000);
    return () => clearTimeout(id);
  }, []);

  if (timedOut) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-16">
        <div className="nb-card rounded-[20px] bg-white p-8 text-center">
          <h2 className="font-display text-2xl text-[#12372A]">
            Taking longer than expected
          </h2>
          <p className="mt-2 text-sm font-medium text-[#111]/75">
            We couldn&apos;t load this gift tree right now. Check your connection and try again.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTimedOut(false);
                router.refresh();
              }}
              className="nb-btn bg-[#FF6B35] px-5 py-2.5 text-sm font-bold text-[#111]"
            >
              Retry
            </button>
            <Link
              href="/demo"
              className="nb-btn bg-[#FFF6E5] px-5 py-2.5 text-sm font-bold text-[#111]"
            >
              Open Live Demo
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-16">
      <div className="nb-card rounded-[20px] bg-white p-8 text-center font-body text-sm font-bold tabular-nums">
        Growing tree...
      </div>
    </main>
  );
}
