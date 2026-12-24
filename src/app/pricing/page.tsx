import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PricingCalculator } from "@/components/PricingCalculator";
import { WavyDivider } from "@/components/WavyDivider";
import { PaymentBadge } from "@/components/PaymentBadge";

export const metadata: Metadata = {
  title: "Pricing & Fees — Grove",
  description:
    "Free to plant a tree. Transparent 4% platform fee per gift with an interactive fee calculator and clear payout timeline.",
};

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        <section className="bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
              Free to plant. Simple 4% fee per gift.
            </h1>
            <p className="mt-4 max-w-2xl text-lg font-medium text-[#111]/80 sm:text-xl">
              No monthly fees, no setup charges. A 4% platform fee is added at checkout so
              the tree owner always receives 100% of every gift box.
            </p>
          </div>
        </section>

        <WavyDivider fillHex="#7BD389" bgHex="#FFF6E5" />

        {/* Leaf-Green Band with Giant Calculator */}
        <section className="bg-[#7BD389] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <PricingCalculator />
          </div>
        </section>

        {/* Plain-Language Fee Table */}
        <section className="border-t-[2.5px] border-[#111] bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h2 className="mb-8 font-display text-3xl font-extrabold">
              Plain-language fee breakdown
            </h2>

            <div className="overflow-hidden rounded-[20px] border-[2.5px] border-[#111] bg-white">
              <table className="w-full text-left text-sm sm:text-base">
                <thead className="border-b-[2.5px] border-[#111] bg-[#E8B4A0]">
                  <tr>
                    <th className="p-4 font-display font-extrabold">Item</th>
                    <th className="p-4 font-display font-extrabold">Cost</th>
                    <th className="p-4 font-display font-extrabold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y-[2px] divide-[#111]/15 font-medium">
                  <tr>
                    <td className="p-4 font-bold">Planting a tree</td>
                    <td className="p-4 font-body tabular-nums font-bold">₦0</td>
                    <td className="p-4">Unlimited wishes and ornaments.</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-bold">Platform fee</td>
                    <td className="p-4 font-body tabular-nums font-bold">4% per gift</td>
                    <td className="p-4">Added at checkout; owner receives 100% of box value.</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-bold">Bank payout</td>
                    <td className="p-4 font-body tabular-nums font-bold">1–2 business days</td>
                    <td className="p-4">Sent to your Nigerian bank account.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href="/new"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-8 font-bold text-base font-extrabold text-[#111]"
              >
                Plant a tree for free
              </Link>
              <PaymentBadge tone="light" />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
