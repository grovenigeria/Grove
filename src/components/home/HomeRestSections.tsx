"use client";

import { useState } from "react";
import Link from "next/link";
import { ArtSlot } from "@/components/ArtSlot";
import { BranchHeading } from "@/components/BranchHeading";
import { OrnamentSvg } from "@/components/OrnamentSvg";
import { RevealOnce } from "@/components/RevealOnce";
import { WavyDivider } from "@/components/WavyDivider";
import { WishLineSection } from "@/components/home/WishLineSection";

const DOORS = [
  {
    title: "Receivers",
    copy: "Plant a tree in 60 seconds. Keep every wish and cash out to your bank anytime.",
    href: "/how-it-works",
    bg: "#7BD389",
    slot: "/Tree-growth-3.png",
  },
  {
    title: "Givers",
    copy: "No app, no login. Tap a friend's link, pick an ornament, and pay securely online.",
    href: "/demo",
    bg: "#E8B4A0",
    slot: "/Hero-hand-gift.png",
  },
  {
    title: "Creators",
    copy: "Turn your bio link into a living wall of fan notes and Naira support.",
    href: "/for-creators",
    bg: "#A8D8EA",
    slot: "/Wishes-chat.png",
  },
];

const TREE_PORTRAITS = [
  {
    title: "Thank-you tree",
    example: "Mrs. Adeyemi's Class",
    raised: "₦11,500",
    pct: 23,
    bg: "#7BD389",
    slot: "/Tree-growth-1.png",
    href: "/for-occasions#thank-you",
  },
  {
    title: "Creator tree",
    example: "Dami's Sunday Mixes",
    raised: "₦42,000",
    pct: 52,
    bg: "#FF6B35",
    slot: "/Tree-growth-2.png",
    href: "/for-creators",
  },
  {
    title: "Wedding tree",
    example: "Chidi & Ada",
    raised: "₦185,000",
    pct: 74,
    bg: "#E8B4A0",
    slot: "/Tree-growth-3.png",
    href: "/for-occasions#weddings",
  },
  {
    title: "Festive tree",
    example: "Adeyemi Family Eid",
    raised: "₦64,000",
    pct: 80,
    bg: "#A8D8EA",
    slot: "/Tree-growth-3.png",
    href: "/for-occasions#christmas-eid",
  },
];

const FAQS = [
  {
    num: "01",
    q: "Do my friends need an app or account?",
    a: "No. Anyone opens your Grove link in their phone browser, picks an ornament, writes a wish, and pays securely online in under 30 seconds.",
    strip: "#7BD389",
  },
  {
    num: "02",
    q: "Are gift amounts visible to everyone?",
    a: "No. Amounts are hidden by default. Only you see the Naira amounts inside Owner View unless you turn on public amounts or a goal bar.",
    strip: "#A8D8EA",
  },
  {
    num: "03",
    q: "How do payouts work?",
    a: "Confirmed gifts add to your available balance right away. Request a payout to your Nigerian bank account anytime—transfers settle in 1–2 business days.",
    strip: "#E8B4A0",
  },
  {
    num: "04",
    q: "How much does Grove charge?",
    a: "Planting a tree is free. A 4% platform fee applies per gift, and givers can choose to cover it at checkout so you receive 100%.",
    strip: "#7BD389",
  },
  {
    num: "05",
    q: "Can I hide an unwanted wish?",
    a: "Yes. Inside Owner View you can hide any ornament or wish from public view with one tap.",
    strip: "#A8D8EA",
  },
];

export function HomeRestSections() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div>
      {/* 4. THREE DOORS */}
      <section className="grove-section border-t-[2.5px] border-[#111] bg-[#FFF6E5] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <BranchHeading title="Three doors into Grove" tagColor="#7BD389" />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {DOORS.map((door, idx) => (
              <RevealOnce
                key={door.title}
                variant={idx === 0 ? "left" : idx === 2 ? "right" : "up"}
              >
                <Link
                  href={door.href}
                  className="grove-panel flex h-[440px] flex-col justify-between overflow-hidden px-6 pt-6 transition-transform hover:-translate-y-1"
                  style={{ backgroundColor: door.bg }}
                >
                  <div>
                    <h3 className="font-display text-3xl font-extrabold text-[#111]">
                      {door.title}
                    </h3>
                    <p className="mt-2 text-base font-medium text-[#111]/85">{door.copy}</p>
                  </div>
                  <div className="-mx-2 mt-4 h-56 overflow-hidden">
                    <ArtSlot
                      src={door.slot}
                      alt={door.title}
                      width={640}
                      height={520}
                      slotName={door.slot}
                      bordered={false}
                      className="h-full"
                    />
                  </div>
                </Link>
              </RevealOnce>
            ))}
          </div>
        </div>
      </section>

      {/* 5. STATEMENT SECTION: "A transfer disappears. A tree stays." */}
      <section className="grove-section border-t-[2.5px] border-[#111] bg-[#12372A] py-16 text-[#FFF6E5] lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <RevealOnce>
            <h2 className="mx-auto max-w-4xl text-center font-display text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
              A transfer disappears. A tree stays.
            </h2>
          </RevealOnce>

          <div className="mt-12 grid grid-cols-1 items-center gap-6 md:grid-cols-2">
            <RevealOnce variant="left">
              <div className="grove-panel bg-[#FFF6E5] p-6 text-[#111] sm:p-8">
                <div className="flex items-center justify-between border-b-[2px] border-[#111]/15 pb-3 text-xs font-bold uppercase text-[#111]/60">
                  <span>SMS Credit Alert</span>
                  <span>14:22</span>
                </div>
                <p className="mt-5 font-body tabular-nums text-xl font-bold">Credit alert ₦5,000.00.</p>
                <p className="mt-2 text-base font-medium text-[#111]/70">
                  Acct: ***4921 • Desc: NIP/TRF/MOB • No name. No message.
                </p>
              </div>
            </RevealOnce>

            <RevealOnce variant="right">
              <div className="grove-panel bg-[#7BD389] p-6 text-[#111] sm:p-8">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border-[2.5px] border-[#111] bg-[#FFF6E5]">
                    <OrnamentSvg type="heart" size={44} />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-[#111]/70">
                      Grove Ornament
                    </p>
                    <p className="font-display text-2xl font-extrabold">Tunde</p>
                  </div>
                </div>
                <div className="mt-5 rounded-[20px] border-[2.5px] border-[#111] bg-[#FFF6E5] p-4">
                  <p className="font-hand text-[24px] leading-snug text-[#111]">
                    &ldquo;Happy Christmas, Mama. You carried us.&rdquo;
                  </p>
                </div>
              </div>
            </RevealOnce>
          </div>
        </div>
      </section>

      {/* 6. WISH LINE */}
      <WishLineSection />

      {/* 7. A TREE FOR EVERY REASON (4 Overlapping Illustrated Tree Portraits) */}
      <section className="grove-section border-t-[2.5px] border-[#111] bg-[#FFF6E5] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <BranchHeading
              title="A tree for every reason"
              subtitle="Sample trees showing how different communities use Grove."
              tagColor="#E8B4A0"
            />
            <span className="mb-10 rounded-full border-[2px] border-[#111] bg-[#E8B4A0] px-3.5 py-1 text-xs font-extrabold uppercase">
              Sample data
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {TREE_PORTRAITS.map((tree, idx) => (
              <RevealOnce key={tree.title}>
                <article
                  className={`grove-panel flex flex-col justify-between overflow-hidden p-5 ${
                    idx % 2 === 1 ? "lg:mt-6" : ""
                  }`}
                  style={{ backgroundColor: tree.bg }}
                >
                  <div>
                    <div className="h-52 overflow-hidden">
                      <ArtSlot
                        src={tree.slot}
                        alt={tree.title}
                        width={720}
                        height={800}
                        slotName={tree.slot}
                        bordered={false}
                        className="h-full"
                      />
                    </div>
                    <h3 className="mt-4 font-display text-2xl font-extrabold text-[#111]">
                      {tree.title}
                    </h3>
                    <p className="text-sm font-bold text-[#111]/75">{tree.example}</p>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between font-body tabular-nums text-xs font-bold text-[#111]">
                        <span>Raised</span>
                        <span>{tree.raised}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border-[2px] border-[#111] bg-[#FFF6E5]">
                        <div
                          className="h-full bg-[#12372A]"
                          style={{ width: `${tree.pct}%` }}
                        />
                      </div>
                    </div>

                    <Link
                      href={tree.href}
                      className="nb-btn flex min-h-[44px] w-full items-center justify-center bg-[#FFF6E5] font-bold text-sm font-extrabold text-[#111]"
                    >
                      See this tree
                    </Link>
                  </div>
                </article>
              </RevealOnce>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FAQ (Single column, large 01/02 numbers, colored answer strip) */}
      <section className="grove-section border-t-[2.5px] border-[#111] bg-[#FFF6E5] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <BranchHeading title="Questions, answered" tagColor="#FF6B35" />

          <div className="divide-y-[2.5px] divide-[#111] border-y-[2.5px] border-[#111]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.num}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-6 text-left"
                  >
                    <div className="flex items-baseline gap-5">
                      <span className="font-display text-3xl font-extrabold text-[#FF6B35] sm:text-4xl">
                        {item.num}
                      </span>
                      <span className="font-display text-xl font-extrabold text-[#111] sm:text-2xl">
                        {item.q}
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[2.5px] border-[#111] bg-white font-display text-xl font-extrabold"
                    >
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>

                  {isOpen && (
                    <div
                      className="mb-6 rounded-[20px] border-[2.5px] border-[#111] p-5 transition-all duration-200"
                      style={{ backgroundColor: item.strip }}
                    >
                      <p className="text-base font-medium leading-relaxed text-[#111] sm:text-lg">
                        {item.a}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <WavyDivider fillHex="#12372A" bgHex="#FFF6E5" />

      {/* 9. FINAL CTA BAND */}
      <section className="grove-section relative overflow-hidden bg-[#12372A] py-16 lg:py-24">
        <div
          aria-hidden="true"
          className="pattern-confetti pointer-events-none absolute inset-0 opacity-[0.08]"
        />
        <div className="relative mx-auto max-w-[1200px] px-4">
          <div className="grove-panel bg-[#7BD389] p-8 sm:p-12">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <h2 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-[#111] sm:text-5xl">
                  Plant your tree in seconds.
                </h2>
                <p className="text-lg font-medium text-[#111]/85">
                  Free to create. Share one link on WhatsApp or IG. Keep every wish for good.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/new"
                    className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-7 font-bold text-base font-extrabold text-[#111]"
                  >
                    Plant a tree
                  </Link>
                  <Link
                    href="/demo"
                    className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FFF6E5] px-7 font-bold text-base font-extrabold text-[#111]"
                  >
                    Try the demo
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6">
                <ArtSlot
                  src="/Tree-growth-3.png"
                  alt="Full bloom Grove gift tree"
                  width={800}
                  height={800}
                  slotName="/Tree-growth-3.png"
                  bgHex="#FFF6E5"
                  className="h-[300px] sm:h-[340px]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
