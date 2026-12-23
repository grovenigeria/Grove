"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { OwnerPanel } from "@/components/OwnerPanel";
import { useToast } from "@/components/ToastProvider";
import { formatNaira } from "@/lib/security";
import { getGrowthStage } from "@/lib/growth";

interface DashboardTree {
  id: string;
  slug: string;
  title: string;
  theme: string;
  totalBoxes: number;
  giftCount: number;
  totalRaisedKobo: number;
  availableBalanceKobo: number;
  recentGifts: Array<{
    id: string;
    giver_name: string;
    is_anonymous: boolean;
    quantity: number;
    amount_kobo: number;
    message: string | null;
    created_at: string;
  }>;
}

export function DashboardClient({ tree }: { tree: DashboardTree }) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const dummyTreeRef = useRef<HTMLDivElement>(null);
  const stage = getGrowthStage(tree.totalBoxes);
  const sharePath = `grove.ng/${tree.slug}`;

  async function handleCopy() {
    const url = `${window.location.origin}/${tree.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    showToast("Link copied!", "success");
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleShare() {
    const url = `${window.location.origin}/${tree.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: tree.title,
          text: `Drop a gift box on ${tree.title}`,
          url,
        });
        return;
      } catch {
        // Fallback
      }
    }
    await handleCopy();
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Tree Preview Card */}
      <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111] sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border-[2px] border-[#111] bg-[#7BD389] px-3 py-0.5 text-xs font-bold">
                Stage {stage.stageNumber}: {stage.name}
              </span>
              <span className="max-w-full truncate rounded-full border-[2px] border-[#111] bg-[#FFF6E5] px-3 py-0.5 text-xs font-bold">
                {sharePath}
              </span>
            </div>
            <h1 className="break-words font-display text-2xl text-[#12372A] sm:text-4xl">
              {tree.title}
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap lg:shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="nb-btn min-h-[46px] bg-white px-4 text-sm font-bold text-[#111]"
            >
              {copied ? "Copied!" : "Copy link"}
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="nb-btn min-h-[46px] bg-[#FFE27A] px-4 text-sm font-bold text-[#111]"
            >
              Share
            </button>
            <Link
              href={`/${tree.slug}`}
              className="nb-btn col-span-2 inline-flex min-h-[46px] items-center justify-center bg-[#FF6B35] px-5 text-sm font-bold text-[#111] sm:col-span-1"
            >
              View public tree
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Stats Row */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="min-w-0 rounded-[18px] border-[2px] border-[#111] bg-white p-4 shadow-[3px_3px_0_#111] sm:p-5">
          <div className="text-[11px] font-bold uppercase text-[#111]/60 sm:text-xs">
            Boxes received
          </div>
          <div className="mt-1 font-display text-2xl text-[#12372A] tabular-nums sm:text-3xl">
            {tree.totalBoxes.toLocaleString()}
          </div>
        </div>
        <div className="min-w-0 rounded-[18px] border-[2px] border-[#111] bg-[#7BD389] p-4 shadow-[3px_3px_0_#111] sm:p-5">
          <div className="text-[11px] font-bold uppercase text-[#111]/75 sm:text-xs">
            Balance
          </div>
          <div className="mt-1 font-display text-2xl text-[#111] tabular-nums sm:text-3xl">
            {formatNaira(tree.availableBalanceKobo)}
          </div>
        </div>
      </section>

      {/* Recent Gifts */}
      <section className="rounded-[20px] border-[2px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111] sm:p-5">
        <h2 className="font-display text-2xl text-[#12372A]">Recent gifts</h2>
        {tree.recentGifts.length === 0 ? (
          <p className="mt-3 text-sm font-medium text-[#111]/65">
            No gifts yet. Share your link to get your first gift box.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {tree.recentGifts.map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border-[1.5px] border-[#111]/20 bg-[#FFF6E5] px-3.5 py-2.5 text-sm sm:px-4"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-bold">
                    {g.is_anonymous ? "Anonymous" : g.giver_name}
                  </span>{" "}
                  <span className="text-xs text-[#111]/70">×{g.quantity} boxes</span>
                  {g.message && (
                    <p className="mt-0.5 break-words text-xs text-[#111]/80">
                      &ldquo;{g.message}&rdquo;
                    </p>
                  )}
                </div>
                <span className="shrink-0 font-bold tabular-nums">{formatNaira(g.amount_kobo)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Payouts & Settings (OwnerPanel) */}
      <section id="payouts" className="scroll-mt-20">
        <div id="settings" className="scroll-mt-20">
          <OwnerPanel
            slug={tree.slug}
            treeContainerRef={dummyTreeRef}
            onVisibilityChanged={() => {}}
          />
        </div>
      </section>
    </div>
  );
}
