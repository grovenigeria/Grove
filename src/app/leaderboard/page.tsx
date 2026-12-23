"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LeaderboardSkeleton, LoadErrorCard } from "@/components/ui/skeletons";

interface GifterRow {
  rank: number;
  displayName: string;
  boxes: number;
}

interface TreeRow {
  rank: number;
  slug: string;
  title: string;
  boxes: number;
}

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<"month" | "all">("month");
  const [gifters, setGifters] = useState<GifterRow[]>([]);
  const [trees, setTrees] = useState<TreeRow[]>([]);
  const [loading, setLoading] = useState(true);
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
    fetch(`/api/leaderboard?scope=global&period=${period}`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => {
        if (!active) return;
        setGifters(Array.isArray(d.gifters) ? d.gifters : []);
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
  }, [period, reloadKey]);

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl text-[#12372A] sm:text-5xl">
              Grove Leaderboard
            </h1>
            <p className="mt-2 text-base font-medium text-[#111]/75">
              Ranked strictly by gift boxes sent — never amounts. Only gifters who opt in appear.
            </p>
          </div>
          <div className="flex gap-2 rounded-[14px] border-[2px] border-[#111] bg-white p-1">
            <button
              type="button"
              onClick={() => setPeriod("month")}
              className={`rounded-[10px] px-3.5 py-1.5 text-xs font-bold ${
                period === "month" ? "bg-[#7BD389]" : ""
              }`}
            >
              This month
            </button>
            <button
              type="button"
              onClick={() => setPeriod("all")}
              className={`rounded-[10px] px-3.5 py-1.5 text-xs font-bold ${
                period === "all" ? "bg-[#7BD389]" : ""
              }`}
            >
              All time
            </button>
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
          <LeaderboardSkeleton onRetry={retry} />
        ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]">
            <h2 className="font-display text-2xl text-[#12372A]">Top gifters</h2>
            {loading ? (
              <p className="mt-4 text-sm font-medium text-[#111]/60">Loading rankings...</p>
            ) : gifters.length === 0 ? (
              <p className="mt-4 text-sm font-medium text-[#111]/60">
                No opted-in gifters yet for this period.
              </p>
            ) : (
              <ol className="mt-4 space-y-2.5">
                {gifters.map((g) => (
                  <li
                    key={`${g.rank}-${g.displayName}`}
                    className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111]/15 bg-[#FFF6E5] px-4 py-2.5 text-sm font-bold"
                  >
                    <span>
                      #{g.rank} {g.displayName}
                    </span>
                    <span className="rounded-full border border-[#111] bg-[#FFE27A] px-2.5 py-0.5 text-xs tabular-nums">
                      {g.boxes} {g.boxes === 1 ? "box" : "boxes"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]">
            <h2 className="font-display text-2xl text-[#12372A]">Fastest-growing trees</h2>
            {loading ? (
              <p className="mt-4 text-sm font-medium text-[#111]/60">Loading trees...</p>
            ) : trees.length === 0 ? (
              <p className="mt-4 text-sm font-medium text-[#111]/60">
                No active trees in the last 7 days yet.
              </p>
            ) : (
              <ol className="mt-4 space-y-2.5">
                {trees.map((t) => (
                  <li
                    key={`${t.rank}-${t.slug}`}
                    className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111]/15 bg-[#FFF6E5] px-4 py-2.5 text-sm font-bold"
                  >
                    <Link href={`/${t.slug}`} className="truncate underline hover:text-[#FF6B35]">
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
