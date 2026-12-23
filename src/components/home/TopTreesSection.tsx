"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BranchHeading } from "@/components/BranchHeading";

interface TopTreeRow {
  rank: number;
  slug: string;
  title: string;
  boxes: number;
}

export function TopTreesSection() {
  const [trees, setTrees] = useState<TopTreeRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/leaderboard?scope=top_trees&limit=10")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        setTrees(Array.isArray(d?.trees) ? d.trees.slice(0, 10) : []);
      })
      .catch(() => {
        if (active) setTrees([]);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="bg-[#FFF6E5] px-4 py-16 text-[#111]">
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <BranchHeading
            title="Top trees"
            subtitle="Trees receiving the most gift boxes. Amounts are never shown."
            tagColor="#7BD389"
          />
          <Link
            href="/leaderboard"
            className="nb-btn inline-flex min-h-[44px] items-center bg-white px-4 text-sm font-bold text-[#111]"
          >
            See full leaderboard
          </Link>
        </div>

        <div className="mt-8 rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111] sm:p-6">
          {!loaded ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="grove-shimmer h-14 rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5]"
                />
              ))}
            </div>
          ) : trees.length === 0 ? (
            <div className="py-8 text-center">
              <p className="font-display text-2xl text-[#12372A]">
                Be the first on the board
              </p>
              <p className="mt-1 text-sm font-medium text-[#111]/70">
                Plant your tree and share your link to start collecting gift boxes.
              </p>
              <Link
                href="/new"
                className="nb-btn mt-4 inline-flex min-h-[44px] items-center bg-[#FF6B35] px-5 text-sm font-bold text-[#111]"
              >
                Plant your tree
              </Link>
            </div>
          ) : (
            <ol className="grid gap-3 sm:grid-cols-2">
              {trees.map((t) => (
                <li
                  key={`${t.rank}-${t.slug}`}
                  className="flex items-center justify-between gap-3 rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] px-4 py-3 text-sm font-bold"
                >
                  <Link
                    href={`/${t.slug}`}
                    className="min-w-0 truncate hover:text-[#FF6B35] hover:underline"
                  >
                    <span className="mr-2 text-[#12372A]">#{t.rank}</span>
                    {t.title}
                  </Link>
                  <span className="shrink-0 rounded-full border-[1.5px] border-[#111] bg-[#7BD389] px-2.5 py-0.5 text-xs tabular-nums">
                    {t.boxes.toLocaleString()} {t.boxes === 1 ? "box" : "boxes"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
