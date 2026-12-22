"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { PublicGift } from "@/lib/types";
import { formatNaira } from "@/lib/security";

interface WishModalProps {
  gift: PublicGift | null;
  onClose: () => void;
}

export function WishModal({ gift, onClose }: WishModalProps) {
  return (
    <AnimatePresence>
      {gift && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111]/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wish-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 26 }}
            className="nb-card relative w-full max-w-md rounded-[12px] bg-[#FFF8E7] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close wish modal"
              className="nb-btn absolute right-4 top-4 flex h-10 w-10 min-h-0 items-center justify-center rounded-[12px] bg-white"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path
                  d="M4 4L14 14M14 4L4 14"
                  stroke="#111111"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[12px] border-[2px] border-[#111] bg-white shadow-[4px_4px_0_#111]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/tree/ornaments/orn-${(((gift.slot_index ?? 0) % 5) + 5) % 5 + 1}.webp`}
                  alt=""
                  width={46}
                  height={46}
                  className="h-11 w-11 object-contain"
                />
              </div>
              <div className="min-w-0 pr-8">
                <p className="text-xs font-bold uppercase tracking-wide text-[#111]/65">
                  Gift from · {gift.quantity || 1} {(gift.quantity || 1) === 1 ? "box" : "boxes"}
                </p>
                <h3
                  id="wish-modal-title"
                  className="truncate font-display text-2xl font-extrabold text-[#111]"
                >
                  {gift.is_anonymous ? "Anonymous" : gift.giver_name}
                </h3>
              </div>
            </div>

            <div className="mt-5 rounded-[12px] border-[2px] border-[#111] bg-white p-4 shadow-[4px_4px_0_#111]">
              <p className="font-hand text-[24px] leading-snug text-[#111]">
                {gift.message ? `“${gift.message}”` : "Sent a gift ornament for your tree."}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#111]/70">
                {new Date(gift.created_at).toLocaleDateString("en-NG", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
              {typeof gift.amount_kobo === "number" && (
                <span className="rounded-[12px] border-[2px] border-[#111] bg-[#FF6B35] px-3 py-1 font-body tabular-nums text-xs font-bold text-[#111]">
                  {formatNaira(gift.amount_kobo)}
                </span>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
