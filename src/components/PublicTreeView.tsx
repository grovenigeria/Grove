"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import type { PublicGift, PublicTreePayload } from "@/lib/types";
import { getGrowthStage, getNextGrowthStage } from "@/lib/growth";
import {
  computeGoalProgress,
  formatTreeCountLabel,
  getTapOrnamentHint,
  pluralize,
  resolveTreeCta,
} from "@/lib/tree-config";
import { formatNaira } from "@/lib/security";
import { ItemIcon } from "./ItemIcon";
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
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [shareFormat, setShareFormat] = useState<"og" | "story" | "square">("og");
  const [sharingImage, setSharingImage] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const treeRef = useRef<HTMLDivElement>(null);
  const prevStageIdxRef = useRef<number>(getGrowthStage(initialPayload.totalBoxes).index);

  useEffect(() => {
    queueMicrotask(() => {
      setHapticsOn(isHapticsEnabled());
      if (typeof window !== "undefined") {
        setIsTouchDevice(window.matchMedia("(pointer: coarse)").matches);
      }
    });
  }, []);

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
      <div className="mx-auto max-w-[540px] lg:max-w-6xl">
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] lg:items-start lg:gap-8">
          {/* LEFT COLUMN (Desktop ~58%): Cover + Title Block, then Tree Stage */}
          <div className="min-w-0 space-y-6">
            {/* Cover + Avatar + Title Block */}
            <section className="overflow-hidden rounded-[16px] border-[2px] border-[#111] bg-white text-[#111] shadow-[3px_3px_0_#111]">
              {tree.cover_image_url && (
                <div className="aspect-[2.5/1] w-full overflow-hidden border-b-[2px] border-[#111] bg-[#FFF6E5] lg:aspect-[3/1]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={tree.cover_image_url}
                    alt={`${tree.title} cover`}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="p-4 sm:p-6">
                {tree.avatar_url && (
                  <div className={tree.cover_image_url ? "-mt-12 mb-3" : "mb-3"}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tree.avatar_url}
                      alt={ownerDisplayName}
                      className="h-16 w-16 rounded-full border-[2px] border-[#111] bg-white object-cover shadow-[2px_2px_0_#111]"
                    />
                  </div>
                )}

                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h1 className="break-words font-display text-3xl leading-tight tracking-tight text-[#12372A] sm:text-4xl lg:text-5xl">
                      {tree.title}
                    </h1>
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-bold text-[#111]/85">
                      <ItemIcon icon={tree.item_icon || "gift"} className="h-4 w-4 shrink-0" />
                      <span>
                        {formatTreeCountLabel({
                          count: totalBoxes,
                          kind: tree.kind,
                          itemName: tree.item_name,
                        })}
                      </span>
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#111]/65">
                      Hosted by <span className="font-bold text-[#111]">{ownerDisplayName}</span> ·{" "}
                      {createdDateStr}
                      {tree.deadline_at
                        ? ` · Ends ${new Date(tree.deadline_at).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setOwnerMode((v) => !v)}
                      className="nb-btn inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[16px] bg-white px-4 text-xs font-bold text-[#111] sm:text-sm"
                    >
                      {ownerMode ? "Hide Owner View" : "Owner View"}
                    </button>
                  )}
                </div>
              </div>
            </section>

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
              <div className="rounded-[16px] border-[2px] border-[#111] bg-[#7BD389] px-4 py-2.5 text-center text-sm font-bold text-[#111] shadow-[3px_3px_0_#111]">
                {stageBanner}
              </div>
            )}

            {/* Realistic Layered Tree */}
            <div>
              <GiftTree
                ref={treeRef}
                title={tree.title}
                theme={tree.theme}
                kind={tree.kind}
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
                  {growthStage.name} · {totalBoxes} {pluralize(totalBoxes, "box", "boxes")}
                </div>
                <div className="mt-0.5 text-xs font-medium opacity-75">
                  {nextStage
                    ? `Next stage at ${nextStage.minBoxes} ${pluralize(
                        nextStage.minBoxes,
                        "box",
                        "boxes"
                      )}`
                    : "Still growing"}
                </div>
                {gifts.length > 0 && Boolean(tree.show_public_wall) && (
                  <p className="mt-1 text-xs font-medium opacity-70">
                    {getTapOrnamentHint(tree.kind)}
                  </p>
                )}
              </div>
            </div>

            {/* Public Wall of Supporters (off by default, approved messages only, no amounts) */}
            {tree.show_public_wall &&
              payload.wallMessages &&
              payload.wallMessages.length > 0 && (
                <section className="space-y-3 rounded-[16px] border-[2px] border-[#111] bg-white p-4 text-[#111] shadow-[3px_3px_0_#111]">
                  <h2 className="font-display text-xl text-[#12372A]">Supporters</h2>
                  <ul className="divide-y divide-[#111]/10">
                    {payload.wallMessages.map((m) => (
                      <li key={m.id} className="py-2.5 text-sm">
                        <div className="font-bold text-[#111]">{m.giver_name}</div>
                        <p className="mt-0.5 text-xs text-[#111]/80">&ldquo;{m.message}&rdquo;</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
          </div>

          {/* RIGHT COLUMN (Desktop ~42%, sticky top-24): Story, Goal, CTAs, Snapshot, Trust, Report */}
          <aside className="min-w-0 space-y-5 lg:sticky lg:top-24">
            {tree.description && (
              <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-4 text-sm leading-relaxed text-[#111]/85 shadow-[3px_3px_0_#111]">
                {tree.description}
              </section>
            )}

            {tree.kind === "fundraiser" &&
              tree.show_goal_progress &&
              tree.goal_amount_kobo &&
              payload.totalRaisedKobo !== null && (
                <section className="space-y-2 rounded-[16px] border-[2px] border-[#111] bg-white p-4 text-[#111] shadow-[3px_3px_0_#111]">
                  {(() => {
                    const progress = computeGoalProgress({
                      totalRaisedKobo: payload.totalRaisedKobo,
                      goalAmountKobo: tree.goal_amount_kobo,
                    });
                    return (
                      <>
                        <div className="flex items-baseline justify-between gap-2 text-sm font-bold tabular-nums">
                          <span>{formatNaira(payload.totalRaisedKobo)} raised</span>
                          <span className="text-xs text-[#111]/70">
                            Goal: {formatNaira(tree.goal_amount_kobo)} ({progress.percent}%)
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-valuenow={progress.percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-3 w-full overflow-hidden rounded-full border border-[#111]/25 bg-[#FFF6E5]"
                        >
                          <div
                            className="h-full rounded-full bg-[#7BD389]"
                            style={{ width: `${progress.percent}%` }}
                          />
                        </div>
                      </>
                    );
                  })()}
                </section>
              )}

            {/* Ended / Frozen Banner */}
            {!tree.is_active || Boolean(tree.deleted_at) ? (
              <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFE27A] p-4 text-center text-sm font-bold text-[#111] shadow-[3px_3px_0_#111]">
                This tree has ended. New contributions are closed, and past notes remain visible.
              </div>
            ) : tree.is_frozen ? (
              <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-4 text-center text-sm font-bold text-[#111] shadow-[3px_3px_0_#111]">
                This page is temporarily paused while under review.
              </div>
            ) : null}

            {/* Share + Primary CTA */}
            <div
              className={`grid gap-3 ${
                !tree.is_active || Boolean(tree.deleted_at) ? "grid-cols-1" : "grid-cols-2"
              }`}
            >
              <button
                type="button"
                onClick={handleShare}
                className="nb-btn flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-[16px] bg-white px-4 text-base font-bold text-[#111]"
              >
                {copiedShare ? "Link Copied!" : "Share"}
              </button>
              {tree.is_active && !tree.deleted_at && (
                <button
                  type="button"
                  disabled={Boolean(tree.is_frozen)}
                  onClick={() => setIsDropOpen(true)}
                  className="nb-btn flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-[16px] px-4 text-base font-bold text-[#111] disabled:opacity-50"
                  style={{ backgroundColor: "var(--theme-accent)" }}
                >
                  {resolveTreeCta(tree.kind, tree.cta_label)}
                </button>
              )}
            </div>

            {/* Share Card Snapshot & Touch-Only Haptics Toggle */}
            <section className="rounded-[16px] border-[2px] border-[#111] bg-white p-4 text-[#111] shadow-[3px_3px_0_#111]">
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
                      className={`rounded-[10px] border-[2px] border-[#111] px-2.5 py-1 text-xs font-bold uppercase cursor-pointer ${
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
                    className="rounded-[12px] border-[2px] border-[#111] bg-[#7BD389] px-3.5 py-2 text-xs font-bold text-[#111] cursor-pointer"
                  >
                    Download card
                  </button>
                  <button
                    type="button"
                    disabled={sharingImage}
                    onClick={() => void handleShareSnapshot("native")}
                    className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5] px-3.5 py-2 text-xs font-bold text-[#111] cursor-pointer"
                  >
                    Share image
                  </button>
                </div>
                {isTouchDevice && (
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
                )}
              </div>
            </section>

            {/* Trust Disclosure (matching card border/shadow tokens) */}
            {(tree.kind === "support" || tree.kind === "fundraiser") && (
              <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] px-4 py-3 text-xs font-semibold text-[#111] shadow-[3px_3px_0_#111]">
                Grove does not verify campaigns. Only contribute to people you trust.
              </div>
            )}

            <div className="text-center">
              <button
                type="button"
                onClick={() => setIsReportOpen(true)}
                className="text-xs font-semibold underline opacity-70 hover:opacity-100 cursor-pointer"
              >
                Report this tree
              </button>
            </div>
          </aside>
        </div>
      </div>

      <WishModal gift={selectedGift} onClose={() => setSelectedGift(null)} />
      <DropGiftModal
        isOpen={isDropOpen}
        onClose={() => setIsDropOpen(false)}
        treeSlug={tree.slug}
        treeId={tree.id}
        kind={tree.kind}
        mode={tree.mode}
        boxPriceKobo={tree.box_price_kobo}
        maxBoxesPerGift={tree.max_boxes_per_gift}
        platformFeePercent={platformFeePercent}
        itemName={tree.item_name}
        itemIcon={tree.item_icon}
        quickPicks={tree.quick_picks}
        allowCustomAmount={tree.allow_custom_amount}
        askContributorName={tree.ask_contributor_name}
        ctaLabel={tree.cta_label}
        thankYouMessage={tree.thank_you_message}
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
