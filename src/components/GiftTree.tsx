"use client";

import { forwardRef, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { PublicGift, TreeKind, TreeMode, TreeThemeId } from "@/lib/types";
import { getEmptyStagePrompt } from "@/lib/tree-config";
import {
  GROWTH_STAGES,
  getGroveSaplingCount,
  getTreeScale,
  resolveTreeGrowth,
} from "@/lib/growth";
import {
  computeDeterministicOrnamentPlacements,
  getStageCanopy,
} from "@/lib/tree-placement";
import { triggerHaptic } from "@/lib/haptics";

interface GiftTreeProps {
  title: string;
  theme: TreeThemeId;
  kind?: TreeKind;
  mode?: TreeMode;
  totalBoxes?: number;
  totalRaisedKobo?: number | null;
  goalAmountKobo?: number | null;
  gifts: PublicGift[];
  onSelectGift: (gift: PublicGift) => void;
  newlyAddedIds?: Set<string>;
  shaking?: boolean;
  stageBurst?: boolean;
  svgClassName?: string;
}

const GROVE_COMPANIONS = [
  { left: "3%", bottom: "16%", scale: 0.34, src: "/tree/stage-3.webp" },
  { left: "82%", bottom: "16%", scale: 0.36, src: "/tree/stage-3.webp" },
  { left: "9%", bottom: "14%", scale: 0.28, src: "/tree/stage-2.webp" },
  { left: "75%", bottom: "14%", scale: 0.3, src: "/tree/stage-2.webp" },
  { left: "1%", bottom: "13%", scale: 0.24, src: "/tree/stage-2.webp" },
  { left: "86%", bottom: "13%", scale: 0.25, src: "/tree/stage-2.webp" },
  { left: "15%", bottom: "13%", scale: 0.22, src: "/tree/stage-1.webp" },
  { left: "69%", bottom: "13%", scale: 0.22, src: "/tree/stage-1.webp" },
  { left: "21%", bottom: "12%", scale: 0.2, src: "/tree/stage-1.webp" },
  { left: "63%", bottom: "12%", scale: 0.2, src: "/tree/stage-1.webp" },
  { left: "27%", bottom: "12%", scale: 0.18, src: "/tree/stage-1.webp" },
  { left: "57%", bottom: "12%", scale: 0.18, src: "/tree/stage-1.webp" },
];

function getBoxImageNumber(quantity: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (quantity >= 40) return 6;
  if (quantity >= 25) return 5;
  if (quantity >= 12) return 4;
  if (quantity >= 6) return 3;
  if (quantity >= 2) return 2;
  return 1;
}

function getBoxClusterOffset(idx: number) {
  // Deterministic organic cluster around trunk base (50% center), staggered per row
  const row = Math.floor(idx / 6);
  const col = idx % 6;
  const baseAngles = [-26, 24, -14, 12, -3, 30];
  const rowStagger = row % 2 === 0 ? 0 : 6;
  const jitterX = ((idx * 19 + row * 7) % 9) - 4;
  const dx = Math.max(-34, Math.min(34, baseAngles[col] + rowStagger + jitterX));
  const dy = row * 9 + ((idx * 11) % 7) - 2;
  const rot = ((idx * 13) % 17) - 8;
  const z = 10 + row * 6 + ((idx * 3) % 5);
  return { dx, dy, rot, z };
}

export const GiftTree = forwardRef<HTMLDivElement, GiftTreeProps>(
  function GiftTree(
    {
      title,
      theme,
      kind = "gift",
      mode = "boxes",
      totalBoxes,
      totalRaisedKobo,
      goalAmountKobo,
      gifts,
      onSelectGift,
      newlyAddedIds,
      shaking = false,
      stageBurst = false,
      svgClassName = "",
    },
    ref
  ) {
    const [isMobile, setIsMobile] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);
    const [swingingId, setSwingingId] = useState<string | null>(null);

    useEffect(() => {
      if (typeof window === "undefined") return;
      const update = () => {
        setIsMobile(window.innerWidth < 768);
        setReducedMotion(
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        );
      };
      queueMicrotask(update);
      window.addEventListener("resize", update, { passive: true });
      return () => window.removeEventListener("resize", update);
    }, []);

    const boxesCount =
      totalBoxes ?? gifts.reduce((acc, g) => acc + (g.quantity || 1), 0);
    const stage = resolveTreeGrowth({
      kind,
      totalBoxes: boxesCount,
      totalRaisedKobo,
      goalAmountKobo,
    }).stage;
    const treeScale = getTreeScale(boxesCount);
    const saplingCount = getGroveSaplingCount(boxesCount);
    const canopyMeta = getStageCanopy(stage.stageNumber);

    // Preload current stage immediately; idle-load remaining stages
    useEffect(() => {
      if (typeof window === "undefined") return;
      const prefetchOthers = () => {
        for (const s of GROWTH_STAGES) {
          if (s.stageNumber === stage.stageNumber) continue;
          const img = new window.Image();
          img.src = s.artSrc;
        }
      };
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (w.requestIdleCallback) {
        const id = w.requestIdleCallback(prefetchOthers);
        return () => w.cancelIdleCallback?.(id);
      }
      const tid = setTimeout(prefetchOthers, 1200);
      return () => clearTimeout(tid);
    }, [stage.stageNumber]);

    // Render caps: max 60 ornaments on mobile, 120 on desktop (newest first, then largest)
    const maxOrnaments = isMobile ? 60 : 120;
    const visibleOrnaments = useMemo(() => {
      if (gifts.length <= maxOrnaments) return gifts;
      const sorted = [...gifts].sort((a, b) => {
        const dt =
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (dt !== 0) return dt;
        return (b.quantity || 1) - (a.quantity || 1);
      });
      return sorted.slice(0, maxOrnaments);
    }, [gifts, maxOrnaments]);

    const placements = useMemo(() => {
      const slots = visibleOrnaments.map((g, idx) => g.slot_index ?? idx);
      return computeDeterministicOrnamentPlacements(slots, stage.stageNumber);
    }, [visibleOrnaments, stage.stageNumber]);

    // Gift box pile at base: max 24 visible boxes, "+N more" chip for the rest
    const visibleBoxes = useMemo(() => gifts.slice(0, 24), [gifts]);
    const extraBoxesCount = Math.max(0, gifts.length - visibleBoxes.length);

    function handleOrnamentTap(gift: PublicGift) {
      triggerHaptic("tap");
      setSwingingId(gift.id);
      setTimeout(
        () => setSwingingId((curr) => (curr === gift.id ? null : curr)),
        600
      );
      onSelectGift(gift);
    }

    return (
      <div
        ref={ref}
        data-theme={theme}
        data-stage={stage.stageNumber}
        className={`relative mx-auto aspect-[4/5] w-full max-w-[540px] overflow-hidden rounded-[16px] select-none lg:aspect-[4/3] lg:max-w-none ${
          shaking ? "tree-shake" : ""
        } ${svgClassName}`}
        role="img"
        aria-label={`${title} — ${stage.name} stage with ${boxesCount} boxes`}
      >
        {/* Grove companion trees (fading in around the main tree past 250 boxes) */}
        {saplingCount > 0 &&
          GROVE_COMPANIONS.slice(0, saplingCount).map((comp, idx) => (
            <motion.img
              key={idx}
              src={comp.src}
              alt=""
              aria-hidden="true"
              initial={reducedMotion ? { opacity: 0.72 } : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 0.78, scale: 1 }}
              transition={{ duration: reducedMotion ? 0.1 : 0.6, delay: idx * 0.04 }}
              style={{
                left: comp.left,
                bottom: comp.bottom,
                width: `${Math.round(comp.scale * 100)}%`,
              }}
              className="pointer-events-none absolute z-0 aspect-[4/5] object-contain opacity-75"
            />
          ))}

        {/* Main Realistic Stage Scene with 1.2s crossfade + continuous 1.00..1.04 scale */}
        <motion.div
          animate={{ scale: treeScale }}
          transition={
            reducedMotion
              ? { duration: 0.1 }
              : { type: "spring", stiffness: 120, damping: 18 }
          }
          style={{ transformOrigin: "50% 82%" }}
          className="relative z-10 h-full w-full"
        >
          <AnimatePresence mode="sync">
            <motion.img
              key={stage.stageNumber}
              src={stage.artSrc}
              alt={`${title} at ${stage.name} stage`}
              width={1200}
              height={1500}
              decoding="async"
              fetchPriority="high"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.1 : 1.2, ease: "easeOut" }}
              className="absolute inset-0 h-full w-full object-cover object-bottom"
            />
          </AnimatePresence>

          {/* Light Ambient Layer (soft round warm light glows, no sparkles or stray leaves) */}
          {!reducedMotion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
            >
              <motion.div
                animate={{ opacity: [0.14, 0.26, 0.14], scale: [0.96, 1.04, 0.96] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-[18%] left-[24%] h-44 w-44 rounded-full bg-[#FFE27A]/30 blur-2xl"
              />
              <motion.div
                animate={{ opacity: [0.1, 0.2, 0.1], scale: [1.02, 0.96, 1.02] }}
                transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-[30%] right-[18%] h-36 w-36 rounded-full bg-[#FF6B35]/20 blur-2xl"
              />
            </div>
          )}

          {/* Stage Growth Falling Leaves Burst (no sparkles) */}
          <AnimatePresence>
            {stageBurst && !reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
              >
                {Array.from({ length: 12 }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{
                      y: -20,
                      x: `${12 + ((i * 73) % 76)}%`,
                      rotate: 0,
                      opacity: 1,
                    }}
                    animate={{
                      y: 420,
                      rotate: i % 2 === 0 ? 180 : -180,
                      opacity: 0,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.5, delay: i * 0.06, ease: "easeOut" }}
                    className="absolute top-8"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 3C18 3 21 9 19 15C17 20 11 22 6 19C3 16 3 10 7 6C9 4 10.5 3 12 3Z"
                        fill={i % 2 === 0 ? "#7BD389" : "#FF6B35"}
                        stroke="#111"
                        strokeWidth="1.6"
                      />
                    </svg>
                  </motion.div>
                ))}
              </div>
            )}
          </AnimatePresence>

          {/* Interactive Ornaments Layer (percentage positioned inside canopy) */}
          <div className="absolute inset-0 z-20">
            <AnimatePresence>
              {visibleOrnaments.map((gift, idx) => {
                const slot = gift.slot_index ?? idx;
                const pos = placements.get(slot);
                if (!pos) return null;
                const isNew = newlyAddedIds?.has(gift.id);
                const isSwinging = swingingId === gift.id;
                const displayName = gift.is_anonymous
                  ? "Anonymous"
                  : gift.giver_name;

                return (
                  <motion.button
                    key={gift.id}
                    type="button"
                    data-testid="tree-ornament"
                    data-slot={slot}
                    data-x={pos.xPct}
                    data-y={pos.yPct}
                    aria-label={`Gift from ${displayName}, ${gift.quantity || 1} boxes. Tap to read wish.`}
                    onClick={() => handleOrnamentTap(gift)}
                    initial={
                      reducedMotion
                        ? { opacity: 1 }
                        : isNew
                          ? { y: -44, scale: 0.6, opacity: 0 }
                          : { scale: 0.9, opacity: 0 }
                    }
                    animate={{
                      y: 0,
                      scale: 1,
                      opacity: 1,
                      rotate: isSwinging
                        ? [0, -14, 12, -8, 4, 0]
                        : pos.tiltDeg,
                    }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={
                      isSwinging
                        ? { duration: 0.55, ease: "easeInOut" }
                        : { type: "spring", stiffness: 280, damping: 16 }
                    }
                    style={{
                      left: `${pos.xPct}%`,
                      top: `${pos.yPct}%`,
                      transformOrigin: "top center",
                    }}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#FFE27A]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/tree/ornaments/orn-${pos.ornamentNumber}.webp`}
                      alt=""
                      width={44}
                      height={44}
                      className={`object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)] transition-transform group-hover:scale-110 ${
                        visibleOrnaments.length > 35
                          ? "h-6 w-6 sm:h-7 sm:w-7"
                          : "h-8 w-8 sm:h-10 sm:w-10"
                      }`}
                    />
                    {mode === "boxes" && (gift.quantity || 1) > 1 && (
                      <span className="absolute -right-1.5 -bottom-1 rounded-full border-[1.5px] border-[#111] bg-[#FFE27A] px-1 py-[1px] text-[9px] leading-none font-bold text-[#111] tabular-nums">
                        ×{gift.quantity}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Gift Box Cluster at Base (max 24 visible boxes + "+N more" chip) */}
          {visibleBoxes.length > 0 && (
            <div
              style={{ top: `${canopyMeta.baseY}%` }}
              className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center"
            >
              <div className="relative h-16 w-[76%]">
                {visibleBoxes.map((gift, idx) => {
                  const boxNum = getBoxImageNumber(gift.quantity || 1);
                  const { dx, dy, rot, z } = getBoxClusterOffset(idx);
                  return (
                    <motion.img
                      key={gift.id}
                      src={`/tree/boxes/box-${boxNum}.webp`}
                      alt=""
                      width={44}
                      height={44}
                      initial={reducedMotion ? { opacity: 1 } : { y: -12, opacity: 0 }}
                      animate={{ y: 0, opacity: 1, rotate: rot }}
                      transition={{
                        duration: 0.25,
                        delay: Math.min(idx * 0.02, 0.3),
                      }}
                      style={{
                        left: `calc(50% + ${dx}%)`,
                        top: `${dy}px`,
                        zIndex: z,
                      }}
                      className="absolute h-8 w-8 -translate-x-1/2 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)] sm:h-10 sm:w-10"
                    />
                  );
                })}
              </div>
              {extraBoxesCount > 0 && (
                <span className="mt-1 rounded-full border-[2px] border-[#111] bg-[#FFF6E5] px-2.5 py-0.5 text-[11px] font-bold text-[#111] shadow-[2px_2px_0_#111] tabular-nums">
                  +{extraBoxesCount} more
                </span>
              )}
            </div>
          )}

          {/* Empty state prompt */}
          {gifts.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center px-4">
              <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5]/95 px-4 py-2 text-xs font-bold text-[#111] shadow-[3px_3px_0_#111]">
                {getEmptyStagePrompt(kind)}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    );
  }
);
