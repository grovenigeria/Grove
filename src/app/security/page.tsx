import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { WavyDivider } from "@/components/WavyDivider";

export const metadata: Metadata = {
  title: "Security & Trust — Grove",
  description:
    "How Grove keeps gifts, payments, and personal data safe with secure online checkout, private amounts, and webhook verification.",
};

const TRUST_STATEMENTS = [
  {
    num: "01",
    title: "Payments handled securely",
    body: "All card, bank transfer, and USSD checkouts run directly through our payment processor. Grove never sees or stores card numbers or bank PINs.",
  },
  {
    num: "02",
    title: "Amounts hidden by default",
    body: "Public visitors only see who sent a gift and their wish. Exact Naira figures stay private in your Owner View.",
  },
  {
    num: "03",
    title: "Server-side webhook verification",
    body: "An ornament only lands on the tree after our payment processor sends a signed webhook confirmation verified against our secret key.",
  },
  {
    num: "04",
    title: "One-click wish moderation",
    body: "Received an unwanted message? Hide any ornament or wish from public view inside Owner View.",
  },
  {
    num: "05",
    title: "Minimal data collected",
    body: "Givers don't need accounts. Email is optional for payment receipts, and user text is sanitized before display.",
  },
  {
    num: "06",
    title: "Clear payout ledger",
    body: "Every confirmed gift, fee, and payout request is logged in Owner View so your balance is always transparent.",
  },
];

const VERIFY_STEPS = [
  { step: "1", label: "Giver pays at checkout" },
  { step: "2", label: "Processor signs webhook" },
  { step: "3", label: "Grove verifies signature" },
  { step: "4", label: "Ornament lands on tree" },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#12372A] text-[#FFF6E5]">
      <Navbar />
      <main>
        <section className="py-16 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
                Real money. Real verification. Zero guesswork.
              </h1>
              <p className="max-w-xl text-lg font-medium text-[#FFF6E5]/85 sm:text-xl">
                Grove is built on secure online checkout and server-side verification so every
                ornament on your tree represents a real confirmed gift.
              </p>
            </div>
            <div className="lg:col-span-5">
              <ArtSlot
                src="/Security-shield.png"
                alt="Grove security shield illustration"
                width={800}
                height={800}
                slotName="/Security-shield.png"
                blend={false}
                className="h-[300px]"
              />
            </div>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#12372A" />

        {/* 6 Numbered Rows (not cards) */}
        <section className="bg-[#FFF6E5] py-16 text-[#111] lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h2 className="mb-8 font-display text-3xl font-extrabold sm:text-4xl">
              How we protect every gift
            </h2>

            <div className="divide-y-[2.5px] divide-[#111] border-y-[2.5px] border-[#111]">
              {TRUST_STATEMENTS.map((item) => (
                <div
                  key={item.num}
                  className="grid grid-cols-1 gap-4 py-7 md:grid-cols-12 md:items-baseline"
                >
                  <div className="font-display text-3xl font-extrabold text-[#FF6B35] md:col-span-2">
                    {item.num}
                  </div>
                  <h3 className="font-display text-2xl font-extrabold md:col-span-4">
                    {item.title}
                  </h3>
                  <p className="text-base font-medium leading-relaxed text-[#111]/80 md:col-span-6">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>

            {/* 4-Step Verification Diagram */}
            <div className="mt-14 rounded-[20px] border-[2.5px] border-[#111] bg-[#7BD389] p-6 sm:p-8">
              <h2 className="font-display text-2xl font-extrabold text-[#111]">
                How a gift is verified
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
                {VERIFY_STEPS.map((v) => (
                  <div
                    key={v.step}
                    className="rounded-[20px] border-[2.5px] border-[#111] bg-[#FFF6E5] p-4"
                  >
                    <div className="font-display text-2xl font-extrabold text-[#FF6B35]">
                      {v.step}
                    </div>
                    <div className="mt-1 font-display text-base font-extrabold text-[#111]">
                      {v.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/terms"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FFF6E5] px-6 font-bold text-base font-extrabold text-[#111]"
              >
                Read Terms of Service
              </Link>
              <Link
                href="/new"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-6 font-bold text-base font-extrabold text-[#111]"
              >
                Plant a tree
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
