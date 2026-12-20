"use client";

import { useState } from "react";
import Link from "next/link";
import { ArtSlot } from "@/components/ArtSlot";
import { BranchHeading } from "@/components/BranchHeading";
import { WavyDivider } from "@/components/WavyDivider";

const TIMELINE_STEPS = [
  {
    num: "01",
    title: "Plant your tree",
    body: "Pick a title, claim your custom grove.gifts link, choose a theme, and set 1–6 Naira gift tiers.",
    slot: "/Tree-growth-1.png",
    bg: "#7BD389",
    stage: "Stage 1: Sprouting",
  },
  {
    num: "02",
    title: "Share one link",
    body: "Drop your link in WhatsApp groups, Instagram bio, or DMs. Friends never need an app or account.",
    slot: "/Hero-hand-gift.png",
    bg: "#A8D8EA",
    stage: "Stage 1 → 2",
  },
  {
    num: "03",
    title: "Friends drop gifts",
    body: "They pick an ornament, write a wish, and pay via Paystack by card, transfer, or USSD.",
    slot: "/Tree-growth-2.png",
    bg: "#E8B4A0",
    stage: "Stage 2: Mid-Bloom",
  },
  {
    num: "04",
    title: "Watch it grow",
    body: "Every confirmed gift hangs a swaying ornament live on your tree. Request a Nigerian bank payout anytime.",
    slot: "/Tree-growth-3.png",
    bg: "#FF6B35",
    stage: "Stage 3: Full Bloom",
  },
];

export function HowItWorksClient() {
  const [selected, setSelected] = useState(0);

  return (
    <div>
      {/* Hero */}
      <section className="bg-[#A8D8EA] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-[#111] sm:text-6xl">
            How Grove works, branch by branch.
          </h1>
          <p className="mt-4 max-w-2xl text-lg font-medium text-[#111]/85 sm:text-xl">
            Four simple steps from planting your link to keeping every wish and cashing out.
          </p>
        </div>
      </section>

      <WavyDivider fillHex="#FFF6E5" bgHex="#A8D8EA" />

      {/* Vertical Growing Timeline along the Branch Line */}
      <section className="bg-[#FFF6E5] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <BranchHeading title="The growing timeline" tagColor="#7BD389" />

          <div className="relative space-y-12 border-l-[3px] border-[#6B4A2F] pl-6 sm:pl-10">
            {TIMELINE_STEPS.map((step, idx) => {
              const isEven = idx % 2 === 1;
              return (
                <div
                  key={step.num}
                  onMouseEnter={() => setSelected(idx)}
                  className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
                >
                  {/* Branch node */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[35px] top-4 h-5 w-5 rounded-full border-[2.5px] border-[#111] sm:-left-[51px] ${
                      selected === idx ? "bg-[#FF6B35]" : "bg-[#7BD389]"
                    }`}
                  />

                  <div className={`space-y-3 lg:col-span-6 ${isEven ? "lg:order-2" : ""}`}>
                    <div className="flex items-center gap-3">
                      <span className="font-display text-4xl font-extrabold text-[#FF6B35]">
                        {step.num}
                      </span>
                      <span className="rounded-full border-[2px] border-[#111] bg-white px-3 py-0.5 text-xs font-extrabold">
                        {step.stage}
                      </span>
                    </div>
                    <h2 className="font-display text-3xl font-extrabold text-[#111]">
                      {step.title}
                    </h2>
                    <p className="text-base font-medium leading-relaxed text-[#111]/80 sm:text-lg">
                      {step.body}
                    </p>
                  </div>

                  <div className={`lg:col-span-6 ${isEven ? "lg:order-1" : ""}`}>
                    <ArtSlot
                      src={step.slot}
                      alt={step.title}
                      width={720}
                      height={560}
                      slotName={step.slot}
                      bgHex={step.bg}
                      className="min-h-[260px]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-14 flex flex-wrap gap-4">
            <Link
              href="/new"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-7 font-bold text-base font-extrabold text-[#111]"
            >
              Plant a tree
            </Link>
            <Link
              href="/demo"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-white px-7 font-bold text-base font-extrabold text-[#111]"
            >
              Try the live demo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
