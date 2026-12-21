import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { WavyDivider } from "@/components/WavyDivider";
import { ArtSlot } from "@/components/ArtSlot";

export const metadata: Metadata = {
  title: "About — Grove",
  description:
    "Why we built Grove: turning plain Naira bank transfers into gifts, names, and wishes people keep.",
};

const MOMENTS = [
  {
    title: "Thank someone properly",
    body: "Teachers, mentors, aunties, or teammates who carried you. Instead of scattered transfers, everyone's wish hangs in one place they can revisit anytime.",
    href: "/for-occasions",
    cta: "See occasions",
    bg: "#7BD389",
  },
  {
    title: "Pool group gifts without spreadsheets",
    body: "Send one link to the WhatsApp group. Friends drop gift boxes in 20 seconds with zero account creation, and you track everything from one ledger.",
    href: "/for-groups",
    cta: "For groups",
    bg: "#A8D8EA",
  },
  {
    title: "Let supporters leave a mark",
    body: "Writers, musicians, podcasters, and community builders get a permanent tree of appreciation instead of anonymous alert notifications.",
    href: "/for-creators",
    cta: "For creators",
    bg: "#E8B4A0",
  },
];

const COMMITMENTS = [
  {
    num: "01",
    title: "Amounts stay private by default",
    body: "Public visitors see names, gift boxes, and wishes — never who sent ₦1,000 vs ₦50,000, unless you choose to make totals public.",
  },
  {
    num: "02",
    title: "Zero app or login for givers",
    body: "Your friends tap your link, pick their gift boxes, write a wish, and pay via Paystack right in their browser.",
  },
  {
    num: "03",
    title: "Paystack-verified from end to end",
    body: "We never see or store card details. Every confirmed gift is verified via Paystack and recorded in an immutable ledger.",
  },
  {
    num: "04",
    title: "Built to stay calm and readable",
    body: "No noisy feeds, no expiring links, and no pressure. Your tree stays online so you can revisit the wishes months or years later.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        {/* Hero */}
        <section className="bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="max-w-3xl font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
                Bank alerts are great. Keeping the words is better.
              </h1>
              <p className="mt-6 max-w-2xl text-lg font-medium leading-relaxed text-[#111]/85 sm:text-xl">
                Every time friends or students pool money in Nigeria, half the joy gets lost in
                an SMS alert with no name and a 12-character narration. We built Grove so the
                gift and the wish stay together on a tree you can look back at.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/new"
                  className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-7 text-base font-bold text-[#111]"
                >
                  Plant a tree
                </Link>
                <Link
                  href="/demo"
                  className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-white px-7 text-base font-bold text-[#111]"
                >
                  See a live tree
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <ArtSlot
                src="/Hero-hand-gift.png"
                alt="Hands sharing a gift on a branch"
                width={640}
                height={520}
                slotName="/Hero-hand-gift.png"
                bgHex="#FFF6E5"
                className="h-[300px] sm:h-[360px]"
              />
            </div>
          </div>
        </section>

        {/* Values as 3 Big Words */}
        <section className="bg-[#12372A] py-14 text-[#FFF6E5]">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 px-4 text-center sm:grid-cols-3">
            <div className="font-display text-4xl text-[#7BD389] sm:text-5xl">
              Warm.
            </div>
            <div className="font-display text-4xl text-[#FF6B35] sm:text-5xl">
              Honest.
            </div>
            <div className="font-display text-4xl text-[#A8D8EA] sm:text-5xl">
              Kept.
            </div>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#12372A" />

        {/* Built for real moments */}
        <section className="bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl">
                Why people plant a Grove
              </h2>
              <p className="mt-3 text-base font-medium leading-relaxed text-[#111]/80 sm:text-lg">
                A transfer disappears in your bank statement. A tree turns every contribution
                into an ornament with a real name and a note attached.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {MOMENTS.map((m) => (
                <div
                  key={m.title}
                  className="grove-panel flex flex-col justify-between p-6"
                  style={{ backgroundColor: m.bg }}
                >
                  <div>
                    <h3 className="font-display text-2xl text-[#111]">{m.title}</h3>
                    <p className="mt-3 text-sm font-medium leading-relaxed text-[#111]/85">
                      {m.body}
                    </p>
                  </div>
                  <div className="mt-6">
                    <Link
                      href={m.href}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#111] underline"
                    >
                      {m.cta} →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Commitments */}
        <section className="bg-[#FFF6E5] pb-16 lg:pb-24 mb-10">
          <div className="mx-auto max-w-[1200px] px-4">
            <div className="grove-panel bg-white p-6 sm:p-10">
              <h2 className="font-display text-3xl text-[#12372A] sm:text-4xl">
                What you can count on
              </h2>
              <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
                {COMMITMENTS.map((item) => (
                  <div key={item.num} className="space-y-2">
                    <div className="font-display text-2xl text-[#FF6B35]">{item.num}</div>
                    <h3 className="font-display text-xl text-[#111]">{item.title}</h3>
                    <p className="text-sm font-medium leading-relaxed text-[#111]/80">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Link
                  href="/new"
                  className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-7 text-base font-bold text-[#111]"
                >
                  Plant your tree
                </Link>
                <Link
                  href="/security"
                  className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FFF6E5] px-7 text-base font-bold text-[#111]"
                >
                  Read how security works
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
