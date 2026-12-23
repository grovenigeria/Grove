"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import type { PublicGift, PublicTreePayload } from "@/lib/types";
import { getGrowthStage, getNextGrowthStage } from "@/lib/growth";
import { isHapticsEnabled, setHapticsEnabled, triggerHaptic } from "@/lib/haptics";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "./ToastProvider";
import { GiftTree } from "./GiftTree";
import { WishModal } from "./WishModal";
import { DropGiftModal } from "./DropGiftModal";
import { OwnerPanel } from "./OwnerPanel";
import { ReportTreeModal } from "./ReportTreeModal";

interface PublicTreeViewProps {
  initialPayload: PublicTreePayload;
  justPaid?: boolean;
  paymentRef?: string;
  paymentFailed?: boolean;
  platformFeePercent?: number;
}

export function PublicTreeView({
  initialPayload,
  justPaid = false,
  paymentRef,
  paymentFailed = false,
  platformFeePercent = 4,
}: PublicTreeViewProps) {
  const { showToast } = useToast();
  const [payload, setPayload] = useState<PublicTreePayload>(initialPayload);
  const [selectedGift, setSelectedGift] = useState<PublicGift | null>(null);
  const [isDropOpen, setIsDropOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [ownerMode, setOwnerMode] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(new Set());
  const [shaking, setShaking] = useState(false);
  const [stageBurst, setStageBurst] = useState(false);
  const [stageBanner, setStageBanner] = useState<string | null>(null);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [topGifters, setTopGifters] = useState<
    Array<{ rank: number; displayName: string; boxes: number }>
  >([]);
  const [shareFormat, setShareFormat] = useState<"og" | "story" | "square">("og");
  const [sharingImage, setSharingImage] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const treeRef = useRef<HTMLDivElement>(null);
  const prevStageIdxRef = useRef<number>(getGrowthStage(initialPayload.totalBoxes).index);

  useEffect(() => {
    queueMicrotask(() => setHapticsOn(isHapticsEnabled()));
  }, []);

  useEffect(() => {
    fetch(`/api/leaderboard?scope=tree&treeId=${encodeURIComponent(payload.tree.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.gifters)) setTopGifters(d.gifters);
      })
      .catch(() => {});
  }, [payload.tree.id, payload.totalBoxes]);

  const fireConfetti = useCallback(() => {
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
      colors: ["#FF6B35", "#7BD389", "#E8B4A0", "#12372A"],
    });
  }, []);

  const refreshTree = useCallback(async () => {
    try {
      const res = await fetch(`/api/trees/${payload.tree.slug}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const fresh: PublicTreePayload = await res.json();
        const nextStage = getGrowthStage(fresh.totalBoxes);
        if (nextStage.index > prevStageIdxRef.current) {
          prevStageIdxRef.current = nextStage.index;
          setStageBurst(true);
          setStageBanner(`Your tree reached ${nextStage.name}`);
          triggerHaptic("stageGrowth");
          setTimeout(() => setStageBurst(false), 1800);
        }
        setPayload(fresh);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [payload.tree.slug]);

  useEffect(() => {
    if (paymentFailed) {
      showToast("Payment was cancelled or failed. No gift was charged.", "error");
    }
  }, [paymentFailed, showToast]);

  useEffect(() => {
    if (!justPaid) return;

    async function verifyAndCelebrate() {
      if (paymentRef) {
        try {
          await fetch(`/api/gifts/verify?ref=${encodeURIComponent(paymentRef)}`, {
            cache: "no-store",
          });
        } catch {
          // Best-effort fallback
        }
      }
      fireConfetti();
      await refreshTree();
      showToast("Your ornament landed on the tree!", "success");
    }

    verifyAndCelebrate();
  }, [justPaid, paymentRef, fireConfetti, refreshTree, showToast]);

  // Subscribe to Supabase Realtime on gifts for this tree
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`tree-gifts-${payload.tree.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "gifts",
          filter: `tree_id=eq.${payload.tree.id}`,
        },
        (change) => {
          const row = change.new as { id?: string; status?: string } | null;
          if (row?.status === "confirmed" && row.id) {
            setNewlyAddedIds((prev) => new Set(prev).add(row.id!));
            setShaking(true);
            setTimeout(() => setShaking(false), 600);
            triggerHaptic("giftConfirmed");
            fireConfetti();
            refreshTree();
          } else if (change.eventType === "UPDATE") {
            refreshTree();
          }
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [payload.tree.id, fireConfetti, refreshTree]);

  // Fallback polling every 10s if Realtime socket is disconnected (skip for static demo)
  useEffect(() => {
    if (realtimeConnected || payload.tree.slug === "demo") return;
    const interval = setInterval(() => {
      refreshTree();
    }, 10_000);
    return () => clearInterval(interval);
  }, [realtimeConnected, payload.tree.slug, refreshTree]);

  function handleDemoGiftConfirmed(simGift: PublicGift) {
    const prevStage = getGrowthStage(payload.totalBoxes);
    const nextBoxes = payload.totalBoxes + (simGift.quantity || 1);
    const nextStage = getGrowthStage(nextBoxes);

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
    triggerHaptic("giftConfirmed");
    fireConfetti();
    if (nextStage.index > prevStage.index) {
      prevStageIdxRef.current = nextStage.index;
      setStageBurst(true);
      setStageBanner(`Your tree reached ${nextStage.name}`);
      triggerHaptic("stageGrowth");
      showToast(`Your tree reached ${nextStage.name}`, "success");
      setTimeout(() => setStageBurst(false), 1800);
    }
  }

  async function handleShareSnapshot(mode: "download" | "native") {
    setSharingImage(true);
    try {
      const shareEndpoint = `/api/trees/${payload.tree.slug}/share?format=${shareFormat}`;
      if (mode === "download") {
        const a = document.createElement("a");
        a.href = shareEndpoint;
        a.download = `grove-${payload.tree.slug}-${shareFormat}.png`;
        a.click();
        return;
      }
      const res = await fetch(shareEndpoint);
      const blob = await res.blob();
      const file = new File([blob], `grove-${payload.tree.slug}-${shareFormat}.png`, {
        type: "image/png",
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: payload.tree.title,
          text: `Drop a gift on ${payload.tree.title}`,
          files: [file],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `grove-${payload.tree.slug}-${shareFormat}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      // User cancelled share or network error
    } finally {
      setSharingImage(false);
    }
  }

  async function handleShare() {
    const shareUrl = window.location.href.split("?")[0];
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
    showToast("Link copied to clipboard!", "success");
    setTimeout(() => setCopiedShare(false), 2000);
  }

  const {
    tree,
    ownerDisplayName,
    tiers,
    gifts,
    totalBoxes,
    isOwner,
  } = payload;
  const growthStage = getGrowthStage(totalBoxes);
  const nextStage = getNextGrowthStage(totalBoxes);
  const createdDateStr = new Date(tree.created_at).toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <main
      data-theme={tree.theme}
      className="min-h-screen px-4 py-8 sm:py-12"
      style={{ backgroundColor: "var(--bg-cream)", color: "var(--theme-text)" }}
    >
      <div className="mx-auto max-w-[540px] space-y-6">
        {tree.slug === "demo" && (
          <div className="fixed bottom-6 right-6 z-40">
            <button
              type="button"
              onClick={() => setIsDropOpen(true)}
              className="nb-btn flex items-center gap-2 rounded-[20px] bg-[#FF6B35] px-5 py-3 text-sm font-bold text-[#111]"
            >
              <span>Drop a gift</span>
            </button>
          </div>
        )}

        {/* Top Tree Header */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl leading-tight tracking-tight sm:text-5xl">
              {tree.title}
            </h1>
            <p className="mt-1 text-sm font-bold opacity-80">
              This tree has {totalBoxes} {totalBoxes === 1 ? "box" : "boxes"}
            </p>
            <p className="mt-1 text-xs font-medium opacity-70">
              Planted by <span className="font-bold">{ownerDisplayName}</span> · {createdDateStr}
            </p>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => setOwnerMode((v) => !v)}
              className="nb-btn inline-flex min-h-[52px] items-center justify-center rounded-[20px] bg-white px-5 text-sm font-bold text-[#111]"
            >
              {ownerMode ? "Hide Owner View" : "Owner View"}
            </button>
          )}
        </section>

        {tree.is_frozen && (
          <div className="rounded-[20px] border-[2.5px] border-[#111] bg-[#FF6B35]/20 p-4 text-sm font-bold text-[#111]">
            This tree is currently paused while under review. New gifts are temporarily disabled.
          </div>
        )}

        {/* Owner View Panel (when toggled) */}
        {isOwner && ownerMode && (
          <OwnerPanel
            slug={tree.slug}
            treeContainerRef={treeRef}
            onVisibilityChanged={refreshTree}
          />
        )}

        {/* Stage Growth Banner */}
        {stageBanner && (
          <div className="mx-auto max-w-[560px] rounded-[16px] border-[2px] border-[#111] bg-[#7BD389] px-4 py-2.5 text-center text-sm font-bold text-[#111] shadow-[3px_3px_0_#111]">
            {stageBanner}
          </div>
        )}

        {/* Realistic Layered Tree */}
        <div className="mx-auto max-w-[540px]">
          <GiftTree
            ref={treeRef}
            title={tree.title}
            theme={tree.theme}
            mode={tree.mode}
            totalBoxes={totalBoxes}
            gifts={gifts}
            onSelectGift={(g) => setSelectedGift(g)}
            newlyAddedIds={newlyAddedIds}
            shaking={shaking}
            stageBurst={stageBurst}
          />
          <div className="mt-3 text-center">
            <div className="text-sm font-bold">
              {growthStage.name} · {totalBoxes} {totalBoxes === 1 ? "box" : "boxes"}
            </div>
            <div className="mt-0.5 text-xs font-medium opacity-75">
              {nextStage
                ? `Next stage at ${nextStage.minBoxes} boxes`
                : "Still growing"}
            </div>
            <p className="mt-1 text-xs font-medium opacity-70">
              Tap a gift on the tree to read the wish
            </p>
          </div>
        </div>

        {/* Ended / Frozen Banner */}
        {(!tree.is_active || Boolean(tree.deleted_at)) ? (
          <div className="mx-auto max-w-[540px] rounded-[16px] border-[2px] border-[#111] bg-[#FFE27A] p-4 text-center text-sm font-bold text-[#111]">
            This tree has ended. New gifts are closed, and past wishes remain visible.
          </div>
        ) : tree.is_frozen ? (
          <div className="mx-auto max-w-[540px] rounded-[16px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-4 text-center text-sm font-bold text-[#111]">
            This tree is temporarily paused and cannot accept gifts right now.
          </div>
        ) : null}

        {/* Two equal buttons under the tree, no icons */}
        <div
          className={`mx-auto grid max-w-[540px] gap-3 ${
            !tree.is_active || Boolean(tree.deleted_at) ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          <button
            type="button"
            onClick={handleShare}
            className="nb-btn flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-[20px] bg-white px-4 text-base font-bold text-[#111]"
          >
            {copiedShare ? "Link Copied!" : "Share"}
          </button>
          {tree.is_active && !tree.deleted_at && (
            <button
              type="button"
              disabled={Boolean(tree.is_frozen)}
              onClick={() => setIsDropOpen(true)}
              className="nb-btn flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-[20px] px-4 text-base font-bold text-[#111] disabled:opacity-50"
              style={{ backgroundColor: "var(--theme-accent)" }}
            >
              Drop a Gift
            </button>
          )}
        </div>

        {/* Share Card Snapshot & Haptics Toggle */}
        <section className="mx-auto max-w-[540px] rounded-[20px] border-[2px] border-[#111] bg-white p-4 text-[#111]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[#111]/70">
              Share tree snapshot
            </span>
            <div className="flex gap-1.5">
              {(["og", "story", "square"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setShareFormat(fmt)}
                  className={`rounded-[10px] border-[2px] border-[#111] px-2.5 py-1 text-xs font-bold uppercase ${
                    shareFormat === fmt ? "bg-[#FFE27A]" : "bg-[#FFF6E5]"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={sharingImage}
                onClick={() => void handleShareSnapshot("download")}
                className="rounded-[12px] border-[2px] border-[#111] bg-[#7BD389] px-3.5 py-2 text-xs font-bold text-[#111]"
              >
                Download card
              </button>
              <button
                type="button"
                disabled={sharingImage}
                onClick={() => void handleShareSnapshot("native")}
                className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5] px-3.5 py-2 text-xs font-bold text-[#111]"
              >
                Share image
              </button>
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold">
              <input
                type="checkbox"
                checked={hapticsOn}
                onChange={(e) => {
                  setHapticsOn(e.target.checked);
                  setHapticsEnabled(e.target.checked);
                }}
                className="h-3.5 w-3.5 accent-[#12372A]"
              />
              <span>Haptics</span>
            </label>
          </div>
        </section>

        {/* Per-Tree Top Gifters Leaderboard */}
        {topGifters.length > 0 && (
          <section className="mx-auto max-w-[540px] rounded-[20px] border-[2px] border-[#111] bg-white p-5 text-[#111]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-[#12372A]">Top gifters</h2>
              <Link href="/leaderboard" className="text-xs font-bold underline">
                Global leaderboard
              </Link>
            </div>
            <ol className="mt-3 space-y-2">
              {topGifters.slice(0, 5).map((g) => (
                <li
                  key={`${g.rank}-${g.displayName}`}
                  className="flex items-center justify-between rounded-[12px] bg-[#FFF6E5] px-3.5 py-2 text-sm font-bold"
                >
                  <span>
                    #{g.rank} {g.displayName}
                  </span>
                  <span className="tabular-nums">
                    {g.boxes} {g.boxes === 1 ? "box" : "boxes"}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="text-center">
          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            className="text-xs font-semibold underline opacity-60 hover:opacity-100"
          >
            Report this tree
          </button>
        </div>
      </div>

      <WishModal gift={selectedGift} onClose={() => setSelectedGift(null)} />
      <DropGiftModal
        isOpen={isDropOpen}
        onClose={() => setIsDropOpen(false)}
        treeSlug={tree.slug}
        treeId={tree.id}
        mode={tree.mode}
        boxPriceKobo={100000}
        maxBoxesPerGift={tree.max_boxes_per_gift}
        platformFeePercent={platformFeePercent}
        tiers={tiers}
        onDemoGiftConfirmed={handleDemoGiftConfirmed}
      />
      <ReportTreeModal
        treeId={tree.id}
        treeTitle={tree.title}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
      />
    </main>
  );
}
