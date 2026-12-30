"use client";

import { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const FAQ_GROUPS = [
  {
    id: "getting-started",
    label: "Getting started",
    strip: "#7BD389",
    items: [
      {
        num: "01",
        q: "How long does it take to plant a tree?",
        a: "About 60 seconds. Sign in with your email, pick a title and custom link, choose a theme, and set your gift tiers.",
      },
      {
        num: "02",
        q: "What can I use Grove for?",
        a: "Thanking a teacher or mentor, creator support, group contributions, weddings, graduations, celebrations, farewells, and birthdays.",
      },
    ],
  },
  {
    id: "gifting",
    label: "Gifting",
    strip: "#A8D8EA",
    items: [
      {
        num: "03",
        q: "Do my friends need to download an app?",
        a: "Never. They open your link in any phone browser, pick an ornament, write a wish, and pay securely online.",
      },
      {
        num: "04",
        q: "Can someone send a gift anonymously?",
        a: "Yes. Givers can toggle 'Send anonymously' so their name shows as Anonymous on the tree.",
      },
    ],
  },
  {
    id: "payments",
    label: "Payments",
    strip: "#E8B4A0",
    items: [
      {
        num: "05",
        q: "What payment methods are supported?",
        a: "We support Nigerian debit cards, bank transfers, USSD, and mobile wallets.",
      },
      {
        num: "06",
        q: "Does Grove store my card details?",
        a: "No. All payment details are entered directly on our payment processor's secure checkout.",
      },
    ],
  },
  {
    id: "payouts",
    label: "Payouts",
    strip: "#7BD389",
    items: [
      {
        num: "07",
        q: "When can I withdraw my gifts?",
        a: "As soon as gifts are confirmed in Owner View, you can request a payout to your Nigerian bank account.",
      },
      {
        num: "08",
        q: "Are gift amounts visible to everyone?",
        a: "No. Amounts are private by default unless you turn on public amounts or a visible goal bar.",
      },
    ],
  },
  {
    id: "safety",
    label: "Safety",
    strip: "#A8D8EA",
    items: [
      {
        num: "09",
        q: "What if someone leaves an inappropriate wish?",
        a: "You can hide any ornament and its message from your public tree in one click inside Owner View.",
      },
      {
        num: "10",
        q: "How do I know a gift is real?",
        a: "Ornaments only appear after our server verifies the payment via a signed webhook.",
      },
    ],
  },
];

export default function FaqPage() {
  const [activeGroup, setActiveGroup] = useState(FAQ_GROUPS[0].id);
  const [openKey, setOpenKey] = useState<string | null>("01");

  const currentGroup = FAQ_GROUPS.find((g) => g.id === activeGroup) ?? FAQ_GROUPS[0];

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4">
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
            Frequently asked questions
          </h1>

          {/* Sticky Category Tabs */}
          <div className="scroll-neat sticky top-[70px] z-30 mt-8 flex gap-2 overflow-x-auto bg-[#FFF6E5] py-3">
            {FAQ_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setActiveGroup(g.id);
                  setOpenKey(g.items[0].num);
                }}
                className={`shrink-0 rounded-full border-[2.5px] border-[#111] px-5 py-2 font-display text-sm font-extrabold ${
                  activeGroup === g.id ? "bg-[#FF6B35] text-[#111]" : "bg-white text-[#111]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* Numbered Expandable Rows */}
          <div className="mt-8 divide-y-[2.5px] divide-[#111] border-y-[2.5px] border-[#111]">
            {currentGroup.items.map((item) => {
              const isOpen = openKey === item.num;
              return (
                <div key={item.num}>
                  <button
                    type="button"
                    onClick={() => setOpenKey(isOpen ? null : item.num)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-6 text-left"
                  >
                    <div className="flex items-baseline gap-5">
                      <span className="font-display text-3xl font-extrabold text-[#FF6B35]">
                        {item.num}
                      </span>
                      <span className="font-display text-xl font-extrabold text-[#111] sm:text-2xl">
                        {item.q}
                      </span>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[2.5px] border-[#111] bg-white font-display text-xl font-extrabold">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>

                  {isOpen && (
                    <div
                      className="mb-6 rounded-[20px] border-[2.5px] border-[#111] p-5"
                      style={{ backgroundColor: currentGroup.strip }}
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

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border-[2.5px] border-[#111] bg-[#E8B4A0] p-6">
            <p className="font-display text-xl font-extrabold">Still stuck? Talk to us.</p>
            <Link
              href="/contact"
              className="nb-btn inline-flex min-h-[48px] items-center justify-center bg-[#FFF6E5] px-6 font-bold text-sm font-extrabold text-[#111]"
            >
              Contact support
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
