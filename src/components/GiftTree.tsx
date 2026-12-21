"use client";

import { forwardRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { PublicGift, TreeMode, TreeThemeId } from "@/lib/types";
import { getSlotPosition } from "@/lib/tree-slots";
import {
  getGrowthStage,
  getGroveSaplingCount,
  getTreeScale,
} from "@/lib/growth";
import { OrnamentSvg } from "./OrnamentSvg";
import { GiftBoxSvg } from "./GiftBoxSvg";

interface GiftTreeProps {
  title: string;
  theme: TreeThemeId;
  mode?: TreeMode;
  totalBoxes?: number;
  gifts: PublicGift[];
  onSelectGift: (gift: PublicGift) => void;
  newlyAddedIds?: Set<string>;
  shaking?: boolean;
  svgClassName?: string;
}

/**
 * Hand-drawn-looking imperfect canopy outline (asymmetric organic scallops)
 */
const HAND_DRAWN_CANOPY_PATH =
  "M 142 352 C 92 349, 54 314, 64 266 C 46 232, 56 184, 98 164 C 102 120, 142 86, 188 94 C 208 58, 254 44, 292 64 C 322 42, 372 52, 388 86 C 436 74, 484 104, 486 150 C 534 166, 554 214, 532 258 C 546 304, 514 348, 464 352 C 426 368, 372 358, 336 362 C 296 368, 256 356, 218 362 C 184 366, 160 360, 142 352 Z";

export const GiftTree = forwardRef<HTMLDivElement, GiftTreeProps>(
  function GiftTree(
    {
      title,
      theme,
      mode = "boxes",
      totalBoxes,
      gifts,
      onSelectGift,
      newlyAddedIds,
      shaking = false,
      svgClassName = "",
    },
    ref
  ) {
    const [swingingId, setSwingingId] = useState<string | null>(null);
    const confirmedCount = gifts.length;
    const boxesCount = totalBoxes ?? gifts.reduce((acc, g) => acc + (g.quantity || 1), 0);
    const growthStage = getGrowthStage(boxesCount);
    const canopyScale = getTreeScale(boxesCount);
    const saplingCount = getGroveSaplingCount(boxesCount);
    const ornamentBoost = growthStage.index >= 5 ? 1.08 : 1;

    function handleOrnamentTap(gift: PublicGift) {
      setSwingingId(gift.id);
      setTimeout(() => setSwingingId((curr) => (curr === gift.id ? null : curr)), 600);
      onSelectGift(gift);
    }

    return (
      <div
        ref={ref}
        data-theme={theme}
        className={`relative w-full ${shaking ? "tree-shake" : ""}`}
      >
        <svg
          viewBox="0 0 600 490"
          className={`h-full w-full select-none ${svgClassName}`}
          role="img"
          aria-label={`${title} gift tree with ${confirmedCount} ornaments`}
        >
          <defs>
            <clipPath id="canopy-handdrawn-clip">
              <path d={HAND_DRAWN_CANOPY_PATH} />
            </clipPath>
          </defs>

          {/* Yellow sun (yellow only on the tree) */}
          <circle cx="518" cy="68" r="24" fill="#111111" />
          <circle
            cx="514"
            cy="64"
            r="24"
            fill="#FFD93D"
            stroke="#111111"
            strokeWidth="3"
          />

          {/* Trunk with bark lines */}
          <g>
            <path
              d="M276 462 L286 320 L248 272 L262 260 L292 296 L300 240 L315 242 L314 298 L342 262 L356 274 L318 322 L328 462 Z"
              fill="#111111"
              transform="translate(5, 0)"
            />
            <path
              d="M276 462 L286 320 L248 272 L262 260 L292 296 L300 240 L315 242 L314 298 L342 262 L356 274 L318 322 L328 462 Z"
              fill="var(--trunk-brown)"
              stroke="#111111"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Bark lines */}
            <path
              d="M294 434 C295 404, 297 380, 296 356 M312 444 C311 416, 313 394, 311 372 M302 396 L302 380"
              stroke="#111111"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>

          {/* Flat ground line */}
          <line
            x1="36"
            y1="462"
            x2="564"
            y2="462"
            stroke="#111111"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Grove saplings planted around the main tree past 250 boxes (1 per 100 boxes, up to 12) */}
          {saplingCount > 0 &&
            Array.from({ length: saplingCount }).map((_, idx) => {
              const positions = [66, 534, 108, 492, 152, 448, 86, 514, 130, 470, 174, 426];
              const sx = positions[idx % positions.length];
              return (
                <g key={idx} transform={`translate(${sx}, 462)`}>
                  <line x1="0" y1="0" x2="0" y2="-22" stroke="#6B4A2F" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="0" cy="-26" r="10" fill="var(--canopy-sage)" stroke="#111111" strokeWidth="2.2" />
                  <circle cx="-6" cy="-20" r="6" fill="var(--canopy-deep)" stroke="#111111" strokeWidth="2" />
                </g>
              );
            })}

          {/* Hand-drawn canopy shape */}
          <motion.g
            animate={{ scale: canopyScale }}
            transition={{ type: "spring", stiffness: 200, damping: 16 }}
            style={{ transformOrigin: "300px 230px" }}
          >
            {/* Extra upper canopy layer for Grand / Ancient stages */}
            {growthStage.index >= 6 && (
              <ellipse
                cx="300"
                cy="118"
                rx="132"
                ry="64"
                fill="var(--canopy-deep)"
                stroke="#111111"
                strokeWidth="3.5"
              />
            )}

            {/* Hard offset shadow */}
            <path d={HAND_DRAWN_CANOPY_PATH} fill="#111111" transform="translate(6, 6)" />

            {/* Flat sage canopy */}
            <path
              d={HAND_DRAWN_CANOPY_PATH}
              fill="var(--canopy-sage)"
              stroke="#111111"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />

            {/* Hard-edged deeper sage shadow crescent clipped inside */}
            <g clipPath="url(#canopy-handdrawn-clip)">
              <path
                d="M 488 106 C 562 178, 560 332, 438 368 C 328 386, 184 378, 114 342 C 204 352, 354 338, 432 280 C 490 236, 504 160, 488 106 Z"
                fill="var(--canopy-deep)"
              />
              <path
                d={HAND_DRAWN_CANOPY_PATH}
                fill="none"
                stroke="#111111"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </g>

            {/* Stage 2+ simple flat blossoms */}
            {growthStage.index >= 2 && (
              <g>
                <circle cx="136" cy="182" r="6" fill="#FF6B35" stroke="#111111" strokeWidth="2" />
                <circle cx="464" cy="176" r="6" fill="#FFD93D" stroke="#111111" strokeWidth="2" />
                <circle cx="308" cy="84" r="6" fill="#FF6B35" stroke="#111111" strokeWidth="2" />
                <circle cx="116" cy="288" r="5.5" fill="#FFD93D" stroke="#111111" strokeWidth="2" />
                <circle cx="484" cy="288" r="5.5" fill="#FF6B35" stroke="#111111" strokeWidth="2" />
              </g>
            )}

            {/* Stage 4+ (Mid-bloom & higher): extra flowers and leaves (no glow, no sparkles) */}
            {growthStage.index >= 4 && (
              <g>
                <circle cx="206" cy="96" r="6" fill="#FFD93D" stroke="#111111" strokeWidth="2" />
                <circle cx="402" cy="100" r="6" fill="#FF6B35" stroke="#111111" strokeWidth="2" />
                <circle cx="268" cy="336" r="5.5" fill="#FFD93D" stroke="#111111" strokeWidth="2" />
                <circle cx="348" cy="332" r="5.5" fill="#FF6B35" stroke="#111111" strokeWidth="2" />
                <path
                  d="M88 214 C78 200, 90 186, 106 192 C104 208, 96 216, 88 214 Z"
                  fill="#9DBF9E"
                  stroke="#111111"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M512 214 C522 200, 510 186, 494 192 C496 208, 504 216, 512 214 Z"
                  fill="#9DBF9E"
                  stroke="#111111"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </motion.g>

          {/* Empty state prompt inside canopy */}
          {confirmedCount === 0 && (
            <g>
              <rect
                x="192"
                y="196"
                width="216"
                height="48"
                rx="12"
                fill="#FFF8E7"
                stroke="#111111"
                strokeWidth="2.5"
              />
              <text
                x="300"
                y="225"
                textAnchor="middle"
                fill="#111111"
                fontSize="14"
                fontWeight="700"
              >
                Be the first to drop a gift
              </text>
            </g>
          )}

          {/* Interactive Ornaments (48-60px) */}
          <AnimatePresence>
            {gifts.map((gift, idx) => {
              const slotIdx = gift.slot_index ?? idx;
              const slot = getSlotPosition(slotIdx);
              const isNew = newlyAddedIds?.has(gift.id);
              const isSwinging = swingingId === gift.id;
              const swayDelay = `${(slotIdx % 7) * 0.45}s`;
              const displayName = gift.is_anonymous ? "Anonymous" : gift.giver_name;
              const finalScale = slot.scale * ornamentBoost;

              return (
                <motion.g
                  key={gift.id}
                  initial={
                    isNew
                      ? { scale: 0.65, y: -110, opacity: 0 }
                      : { scale: 0.85, y: 0, opacity: 0 }
                  }
                  animate={{
                    scale: finalScale,
                    y: 0,
                    opacity: 1,
                    rotate: isSwinging ? [0, -14, 12, -8, 4, 0] : 0,
                  }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={
                    isSwinging
                      ? { duration: 0.55, ease: "easeInOut" }
                      : {
                          type: "spring",
                          stiffness: 320,
                          damping: 14,
                          mass: 0.9,
                        }
                  }
                  style={{
                    transformOrigin: `${slot.x}px ${slot.y}px`,
                  }}
                >
                  <g
                    transform={`translate(${slot.x - 27}, ${slot.y - 27})`}
                    className="cursor-pointer group"
                    role="button"
                    tabIndex={0}
                    aria-label={`Gift from ${displayName}. Tap to read wish.`}
                    onClick={() => handleOrnamentTap(gift)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOrnamentTap(gift);
                      }
                    }}
                  >
                    <rect x="-4" y="-4" width="62" height="62" fill="transparent" />
                    <g
                      className="ornament-sway transition-transform duration-150 group-hover:scale-110 group-focus-visible:scale-110"
                      style={{ animationDelay: swayDelay }}
                    >
                      {mode === "boxes" ? (
                        <foreignObject x="-4" y="-4" width="62" height="62">
                          <div className="flex h-full w-full items-center justify-center">
                            <GiftBoxSvg quantity={gift.quantity || 1} size={52} />
                          </div>
                        </foreignObject>
                      ) : (
                        <OrnamentSvg type={gift.ornament_type} size={54} />
                      )}
                    </g>
                  </g>
                </motion.g>
              );
            })}
          </AnimatePresence>
        </svg>
      </div>
    );
  }
);
