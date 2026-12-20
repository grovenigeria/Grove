"use client";

import { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";

const CATEGORIES = [
  { name: "Getting started", bg: "#7BD389", slot: "/Tree-growth-1.png" },
  { name: "Gifting", bg: "#E8B4A0", slot: "/Hero-hand-gift.png" },
  { name: "Payments & Payouts", bg: "#A8D8EA", slot: "/Wishes-chat.png" },
  { name: "Safety", bg: "#FF6B35", slot: "/Security-shield.png" },
];

const HELP_ARTICLES = [
  {
    category: "Getting started",
    title: "How to plant your first gift tree",
    summary: "Sign in with email, pick a purpose, choose your theme, and claim your custom link.",
  },
  {
    category: "Getting started",
    title: "Choosing between Pop, Calm, and Festive themes",
    summary: "Pop is bright cream and tangerine, Calm is soft clay & leaf for weddings, Festive is forest green.",
  },
  {
    category: "Gifting",
    title: "How to drop a gift without an account",
    summary: "Open any Grove link, choose an ornament tier, write your wish, and complete Paystack checkout.",
  },
  {
    category: "Payments & Payouts",
    title: "Understanding the 4% platform fee",
    summary: "Givers can cover the 4% fee at checkout so receivers keep 100% of the gift amount.",
  },
  {
    category: "Payments & Payouts",
    title: "How long bank payouts take",
    summary: "Request a payout in Owner View. Transfers are processed via Paystack within 1–2 business days.",
  },
  {
    category: "Safety",
    title: "Hiding an ornament or message from your tree",
    summary: "Open Owner View on your tree page and toggle visibility on any gift in one click.",
  },
];

export default function HelpPage() {
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState<string | null>(null);

  const filtered = HELP_ARTICLES.filter((a) => {
    const matchesCat = !activeCat || a.category === activeCat;
    const matchesQuery =
      !query.trim() ||
      a.title.toLowerCase().includes(query.toLowerCase()) ||
      a.summary.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        {/* Search Bar Hero */}
        <section className="bg-[#A8D8EA] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-4">
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
              Help Center
            </h1>
            <p className="mt-3 max-w-2xl text-lg font-medium text-[#111]/85">
              Search guides on planting trees, sending gifts, and managing payouts.
            </p>
            <div className="mt-6 max-w-xl">
              <label htmlFor="help-search" className="sr-only">
                Search help articles
              </label>
              <input
                id="help-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search articles (e.g. payout, fee, hide)..."
                className="nb-input w-full px-5 py-3.5 text-base font-semibold"
              />
            </div>
          </div>
        </section>

        {/* Colored Illustrated Category Tiles + Article List */}
        <section className="py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CATEGORIES.map((cat) => {
                const selected = activeCat === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setActiveCat(selected ? null : cat.name)}
                    className={`grove-panel overflow-hidden p-4 text-left transition-transform ${
                      selected ? "-translate-y-1 ring-2 ring-[#111]" : "hover:-translate-y-0.5"
                    }`}
                    style={{ backgroundColor: cat.bg }}
                  >
                    <div className="mb-3 h-28 overflow-hidden">
                      <ArtSlot
                        src={cat.slot}
                        alt={cat.name}
                        width={400}
                        height={240}
                        slotName={cat.slot}
                        bordered={false}
                        className="h-full"
                      />
                    </div>
                    <div className="font-display text-lg font-extrabold text-[#111]">
                      {cat.name}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-12 divide-y-[2.5px] divide-[#111] border-y-[2.5px] border-[#111]">
              {filtered.length === 0 ? (
                <div className="py-8 font-bold">
                  No articles matched.{" "}
                  <Link href="/contact" className="text-[#FF6B35] underline">
                    Contact support
                  </Link>
                  .
                </div>
              ) : (
                filtered.map((article) => (
                  <article key={article.title} className="py-6">
                    <span className="text-xs font-extrabold uppercase text-[#FF6B35]">
                      {article.category}
                    </span>
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-[#111]">
                      {article.title}
                    </h2>
                    <p className="mt-1.5 text-base font-medium text-[#111]/80">
                      {article.summary}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
