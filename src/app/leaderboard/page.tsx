"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useDelayedPending } from "@/components/ui/skeleton";
import { LeaderboardSkeleton, LoadErrorCard } from "@/components/ui/skeletons";

interface TreeRow {
  rank: number;
  slug: string;
  title: string;
  boxes: number;
}

export default function LeaderboardPage() {
  const [trees, setTrees] = useState<TreeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedPending(loading, 150);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => {
    setError(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setLoading(true);
        setError(false);
      }
    });
    fetch("/api/leaderboard?scope=top_trees&limit=20")
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => {
        if (!active) return;
        setTrees(Array.isArray(d.trees) ? d.trees : []);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl text-[#12372A] sm:text-5xl">
              Top Trees Board
            </h1>
            <p className="mt-2 text-base font-medium text-[#111]/75">
              Ranked strictly by gift boxes received — never amounts. Only trees opted in by their owners appear.
            </p>
          </div>
        </div>

        {error ? (
          <div className="mt-8">
            <LoadErrorCard
              title="Could not load leaderboard"
              message="We couldn't fetch the latest rankings. Please try again."
              onRetry={retry}
            />
          </div>
        ) : loading ? (
          showSkeleton ? <LeaderboardSkeleton onRetry={retry} /> : <div className="mt-8 min-h-[420px]" />
        ) : (
        <div className="mt-8">
          <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]">
            <h2 className="font-display text-2xl text-[#12372A]">Top trees</h2>
            {trees.length === 0 ? (
              <p className="mt-4 text-sm font-medium text-[#111]/60">
                Be the first on the board — plant a tree and share your link.
              </p>
            ) : (
              <ol className="mt-4 grid gap-3 sm:grid-cols-2">
                {trees.map((t) => (
                  <li
                    key={`${t.rank}-${t.slug}`}
                    className="flex items-center justify-between gap-2 rounded-[14px] border-[2px] border-[#111]/15 bg-[#FFF6E5] px-4 py-2.5 text-sm font-bold"
                  >
                    <Link href={`/${t.slug}`} className="min-w-0 truncate underline hover:text-[#FF6B35]">
                      #{t.rank} {t.title}
                    </Link>
                    <span className="shrink-0 rounded-full border border-[#111] bg-[#7BD389] px-2.5 py-0.5 text-xs tabular-nums">
                      {t.boxes} {t.boxes === 1 ? "box" : "boxes"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
