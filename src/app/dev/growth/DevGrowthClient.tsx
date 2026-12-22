"use client";

import { useMemo, useState } from "react";
import { GiftTree } from "@/components/GiftTree";
import { getGrowthStage, getNextGrowthStage } from "@/lib/growth";
import { triggerHaptic } from "@/lib/haptics";
import type { PublicGift } from "@/lib/types";

const PRESET_COUNTS = [0, 1, 5, 6, 15, 30, 40, 60, 120, 250, 1000, 100000];
const BASE_TS = Date.parse("2026-12-20T12:00:00.000Z");

export default function DevGrowthClient() {
  const [boxCount, setBoxCount] = useState(0);
  const [extraGifts, setExtraGifts] = useState<PublicGift[]>([]);
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(new Set());
  const [shaking, setShaking] = useState(false);
  const [stageBurst, setStageBurst] = useState(false);
  const [selectedGift, setSelectedGift] = useState<PublicGift | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const generatedGifts = useMemo<PublicGift[]>(() => {
    if (boxCount <= 0) return [];
    const ornamentCount = Math.min(130, Math.max(1, Math.ceil(boxCount / 3)));
    const avgQty = Math.max(1, Math.floor(boxCount / ornamentCount));
    return Array.from({ length: ornamentCount }).map((_, idx) => ({
      id: `sim-slot-${idx}`,
      tree_id: "dev-tree",
      tier_id: null,
      giver_name: `Friend ${idx + 1}`,
      is_anonymous: false,
      message: `Wishing you joy from box #${idx + 1}`,
      ornament_type: "leaf",
      quantity: idx === 0 ? Math.max(1, boxCount - avgQty * (ornamentCount - 1)) : avgQty,
      slot_index: idx,
      is_hidden: false,
      created_at: new Date(BASE_TS - idx * 60_000).toISOString(),
    }));
  }, [boxCount]);

  const allGifts = useMemo(
    () => [...generatedGifts, ...extraGifts],
    [generatedGifts, extraGifts]
  );

  const stage = getGrowthStage(boxCount);
  const nextStage = getNextGrowthStage(boxCount);

  function simulateGift() {
    const prevStage = getGrowthStage(boxCount);
    const addedBoxes = 5;
    const nextTotal = boxCount + addedBoxes;
    const next = getGrowthStage(nextTotal);

    const newGift: PublicGift = {
      id: `live-${Date.now()}`,
      tree_id: "dev-tree",
      tier_id: null,
      giver_name: "Ada",
      is_anonymous: false,
      message: "Live simulated gift drop!",
      ornament_type: "heart",
      quantity: addedBoxes,
      slot_index: allGifts.length,
      is_hidden: false,
      created_at: new Date().toISOString(),
    };

    setBoxCount(nextTotal);
    setExtraGifts((prev) => [newGift, ...prev]);
    setNewlyAddedIds((prev) => new Set(prev).add(newGift.id));
    setShaking(true);
    setTimeout(() => setShaking(false), 600);
    triggerHaptic("giftConfirmed");

    if (next.index > prevStage.index) {
      setStageBurst(true);
      setBanner(`Your tree reached ${next.name}`);
      triggerHaptic("stageGrowth");
      setTimeout(() => setStageBurst(false), 1800);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF6E5] px-4 py-10 text-[#111]">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl text-[#12372A]">
              Dev: Tree Growth Preview
            </h1>
            <p className="text-sm font-semibold text-[#111]/75">
              Stage {stage.stageNumber}: {stage.name} · {boxCount.toLocaleString()} boxes{" "}
              {nextStage ? `(Next: ${nextStage.name} at ${nextStage.minBoxes})` : "(Still growing)"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={simulateGift}
              className="nb-btn bg-[#FF6B35] px-4 py-2 text-sm font-bold text-[#111]"
            >
              Simulate gift (+5 boxes)
            </button>
            <button
              type="button"
              onClick={() => triggerHaptic("stageGrowth")}
              className="nb-btn bg-[#7BD389] px-4 py-2 text-sm font-bold text-[#111]"
            >
              Test haptics
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setBoxCount(n);
                setExtraGifts([]);
                setBanner(null);
              }}
              className={`rounded-[12px] border-[2px] border-[#111] px-3 py-1.5 text-xs font-bold tabular-nums ${
                boxCount === n ? "bg-[#12372A] text-[#FFF6E5]" : "bg-white text-[#111]"
              }`}
            >
              {n.toLocaleString()}
            </button>
          ))}
        </div>

        {banner && (
          <div className="rounded-[14px] border-[2px] border-[#111] bg-[#7BD389] px-4 py-2.5 text-center text-sm font-bold">
            {banner}
          </div>
        )}

        <GiftTree
          title="Dev Growth Tree"
          theme="pop"
          mode="boxes"
          totalBoxes={boxCount}
          gifts={allGifts}
          onSelectGift={setSelectedGift}
          newlyAddedIds={newlyAddedIds}
          shaking={shaking}
          stageBurst={stageBurst}
        />

        {selectedGift && (
          <div className="rounded-[16px] border-[2px] border-[#111] bg-white p-4 text-sm">
            <strong>{selectedGift.giver_name}</strong> ({selectedGift.quantity} boxes):{" "}
            {selectedGift.message}
          </div>
        )}
      </div>
    </div>
  );
}
