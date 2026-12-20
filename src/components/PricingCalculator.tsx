"use client";

import { useState } from "react";
import { formatNaira } from "@/lib/security";

export function PricingCalculator() {
  const [amountNaira, setAmountNaira] = useState(5000);
  const [giverCoversFee, setGiverCoversFee] = useState(true);

  const safeAmount = Math.max(500, Number.isFinite(amountNaira) ? amountNaira : 500);
  const feeNaira = Math.round(safeAmount * 0.04);
  const giverPays = giverCoversFee ? safeAmount + feeNaira : safeAmount;
  const receiverGets = giverCoversFee ? safeAmount : Math.max(0, safeAmount - feeNaira);

  return (
    <div className="grove-panel bg-[#FFF6E5] p-6 sm:p-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="font-display text-3xl font-extrabold text-[#111]">
          Fee calculator
        </h2>
        <span className="font-body tabular-nums text-2xl font-extrabold text-[#12372A]">
          {formatNaira(safeAmount * 100)}
        </span>
      </div>

      <div className="mt-6 space-y-6">
        <div>
          <label htmlFor="calc-slider" className="mb-2 block text-sm font-bold text-[#111]">
            Slide to pick a gift amount (₦500 – ₦250,000)
          </label>
          <input
            id="calc-slider"
            type="range"
            min={500}
            max={250000}
            step={500}
            value={Math.min(250000, safeAmount)}
            onChange={(e) => setAmountNaira(Number(e.target.value))}
            className="h-3 w-full cursor-pointer accent-[#FF6B35]"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => setGiverCoversFee(true)}
            className={`nb-btn flex-1 px-4 font-bold text-sm font-extrabold ${
              giverCoversFee ? "bg-[#FF6B35] text-[#111]" : "bg-white text-[#111]"
            }`}
          >
            Giver covers 4% fee
          </button>
          <button
            type="button"
            onClick={() => setGiverCoversFee(false)}
            className={`nb-btn flex-1 px-4 font-bold text-sm font-extrabold ${
              !giverCoversFee ? "bg-[#FF6B35] text-[#111]" : "bg-white text-[#111]"
            }`}
          >
            Receiver absorbs 4% fee
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5">
            <div className="text-xs font-bold uppercase text-[#111]/65">Giver pays</div>
            <div className="mt-1 font-body tabular-nums text-2xl font-extrabold text-[#111]">
              {formatNaira(giverPays * 100)}
            </div>
          </div>
          <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5">
            <div className="text-xs font-bold uppercase text-[#111]/65">4% fee</div>
            <div className="mt-1 font-body tabular-nums text-2xl font-extrabold text-[#111]">
              {formatNaira(feeNaira * 100)}
            </div>
          </div>
          <div className="rounded-[20px] border-[2.5px] border-[#111] bg-[#7BD389] p-5">
            <div className="text-xs font-bold uppercase text-[#111]/75">Receiver gets</div>
            <div className="mt-1 font-body tabular-nums text-2xl font-extrabold text-[#111]">
              {formatNaira(receiverGets * 100)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
