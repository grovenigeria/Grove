"use client";

import { useState } from "react";
import confetti from "canvas-confetti";
import type { PublicGift, PublicTreePayload } from "@/lib/types";
import { formatNaira } from "@/lib/security";
import { GiftTree } from "./GiftTree";
import { WishModal } from "./WishModal";
import { DropGiftModal } from "./DropGiftModal";

interface DemoTreeCardProps {
  initialPayload: PublicTreePayload;
}

const PINNED_WISHES = [
  {
    text: "Happy Christmas, Mama. You carried us.",
    author: "Tunde",
    positionClass: "left-0 top-6 sm:-left-2 sm:top-10",
  },
  {
    text: "Thank you for believing in my code.",
    author: "Amaka",
    positionClass: "right-0 top-20 sm:-right-2 sm:top-24",
  },
  {
    text: "From all of us at Block C.",
    author: "Block C",
    positionClass: "left-2 bottom-16 sm:left-4 sm:bottom-20",
  },
];

export function DemoTreeCard({ initialPayload }: DemoTreeCardProps) {
  const [payload, setPayload] = useState<PublicTreePayload>(initialPayload);
  const [selectedGift, setSelectedGift] = useState<PublicGift | null>(null);
  const [isDropOpen, setIsDropOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(new Set());
  const [shaking, setShaking] = useState(false);

  function fireConfetti() {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    confetti({
      particleCount: 45,
      spread: 60,
      origin: { y: 0.6 },
      shapes: ["circle"],
      colors: ["#FF6B35", "#FFD93D", "#9DBF9E", "#111111"],
    });
  }

  function handleDemoGiftConfirmed(simGift: PublicGift) {
    setNewlyAddedIds((prev) => new Set(prev).add(simGift.id));
    setPayload((prev) => ({
      ...prev,
      gifts: [...prev.gifts, { ...simGift, slot_index: prev.gifts.length }],
      giftCount: prev.giftCount + 1,
      totalBoxes: prev.totalBoxes + (simGift.quantity || 1),
      totalRaisedKobo:
        prev.totalRaisedKobo !== null
          ? prev.totalRaisedKobo + (simGift.amount_kobo ?? 100000)
          : null,
    }));
    setShaking(true);
    setTimeout(() => setShaking(false), 600);
    fireConfetti();
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}/demo`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: payload.tree.title,
          text: `Drop a gift on ${payload.tree.title}!`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  }

  const { tree, tiers, gifts, totalRaisedKobo } = payload;
  const goalPct =
    tree.goal_amount_kobo && totalRaisedKobo !== null
      ? Math.min(100, Math.round((totalRaisedKobo / tree.goal_amount_kobo) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {/* Only tilted element on the page (-1deg): tree header & progress */}
      <div className="nb-card -rotate-1 rounded-[12px] bg-white p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-[28px]">
            {tree.title}
          </h2>
          <span className="shrink-0 text-sm font-bold text-[#111]/75">
            {gifts.length} {gifts.length === 1 ? "gift" : "gifts"}
          </span>
        </div>

        {tree.goal_amount_kobo && totalRaisedKobo !== null && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#111]/70">Goal progress</span>
              <span className="font-body tabular-nums">
                {formatNaira(totalRaisedKobo)} / {formatNaira(tree.goal_amount_kobo)}
              </span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7]">
              <div
                className="h-full border-r-[2px] border-[#111] bg-[#FF6B35] transition-all duration-500"
                style={{ width: `${Math.max(4, goalPct)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Open tree scene directly on the page (no card frame) */}
      <div className="relative">
        <div className="h-[380px] w-full lg:h-[480px]">
          <GiftTree
            title={tree.title}
            theme={tree.theme}
            gifts={gifts}
            onSelectGift={(g) => setSelectedGift(g)}
            newlyAddedIds={newlyAddedIds}
            shaking={shaking}
          />
        </div>

        {/* 3 pinned wish speech-bubbles around the tree */}
        <div className="pointer-events-none hidden sm:block">
          {PINNED_WISHES.map((wish) => (
            <div
              key={wish.author}
              className={`absolute z-10 max-w-[195px] rounded-[12px] border-[2px] border-[#111] bg-white px-3 py-2 text-xs leading-snug shadow-[4px_4px_0_#111] ${wish.positionClass}`}
            >
              <p className="font-medium text-[#111]">“{wish.text}”</p>
              <p className="mt-1 font-bold text-[#111]/75">— {wish.author}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile wish bubbles (stacked cleanly below tree so they never crowd 375px) */}
      <div className="grid grid-cols-1 gap-2 sm:hidden">
        {PINNED_WISHES.map((wish) => (
          <div
            key={wish.author}
            className="rounded-[12px] border-[2px] border-[#111] bg-white px-3 py-2 text-xs shadow-[4px_4px_0_#111]"
          >
            <span className="font-medium text-[#111]">“{wish.text}”</span>{" "}
            <span className="font-bold text-[#111]/75">— {wish.author}</span>
          </div>
        ))}
      </div>

      {/* Caption strictly below the ground */}
      <p className="text-center text-xs font-medium text-[#111]/75">
        Tap an ornament to read the wish
      </p>

      {/* Two equal buttons under the tree, no icons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleShare}
          className="nb-btn flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-[12px] bg-white px-4 font-bold text-base font-extrabold text-[#111]"
        >
          {copiedShare ? "Link Copied!" : "Share"}
        </button>
        <button
          type="button"
          onClick={() => setIsDropOpen(true)}
          className="nb-btn flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-[12px] bg-[#FF6B35] px-4 font-bold text-base font-extrabold text-[#111]"
        >
          Drop a Gift
        </button>
      </div>

      <WishModal gift={selectedGift} onClose={() => setSelectedGift(null)} />
      <DropGiftModal
        isOpen={isDropOpen}
        onClose={() => setIsDropOpen(false)}
        treeSlug={tree.slug}
        treeId={tree.id}
        tiers={tiers}
        onDemoGiftConfirmed={handleDemoGiftConfirmed}
      />
    </div>
  );
}
