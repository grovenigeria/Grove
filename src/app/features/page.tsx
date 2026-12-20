import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { WavyDivider } from "@/components/WavyDivider";

export const metadata: Metadata = {
  title: "Features — Grove",
  description:
    "Explore Grove features: custom ornament tiers, live growing tree, pinned wishes, goal bar, snapshot sharing, themes, and Owner View.",
};

const FEATURE_ROWS = [
  {
    title: "Tiers and ornaments",
    lines: [
      "Create 1 to 6 gift tiers in Naira with custom labels.",
      "Pair each tier with Leaf, Lantern, Fruit, or Heart ornaments.",
      "Givers pick a tier in seconds without doing math.",
    ],
    bg: "#FFF6E5",
    artBg: "#7BD389",
    slot: "/Tree-growth-1.png",
  },
  {
    title: "Live growing tree",
    lines: [
      "Your tree starts sprouting and evolves to Mid-Bloom at 5 gifts and Full Bloom at 10+.",
      "Every confirmed Paystack gift drops onto the canopy in real time.",
      "Tap any ornament to swing it and read the wish inside.",
    ],
    bg: "#A8D8EA",
    artBg: "#FFF6E5",
    slot: "/Tree-growth-2.png",
  },
  {
    title: "Wishes that stay",
    lines: [
      "Every gift carries the giver's name (or Anonymous) and a personal note.",
      "Unlike bank SMS alerts, wishes never get buried in a transaction history.",
      "Revisit your tree months or years later.",
    ],
    bg: "#E8B4A0",
    artBg: "#FFF6E5",
    slot: "/Wishes-chat.png",
  },
  {
    title: "Optional goal bar",
    lines: [
      "Pooling funds for a wedding, send-off, or class gift? Add a Naira target.",
      "Everyone sees progress toward the goal while individual gift amounts stay private.",
      "Leave the goal blank for open-ended appreciation or creator tip jars.",
    ],
    bg: "#7BD389",
    artBg: "#FFF6E5",
    slot: "/Hero-hand-gift.png",
  },
  {
    title: "Snapshot sharing",
    lines: [
      "Download a crisp PNG snapshot of your tree straight from Owner View.",
      "Post your blooming tree on WhatsApp Status, Instagram, or X to thank supporters.",
      "Every tree also gets a custom OpenGraph preview image when shared.",
    ],
    bg: "#FFF6E5",
    artBg: "#A8D8EA",
    slot: "/Tree-growth-3.png",
  },
  {
    title: "Three curated themes",
    lines: [
      "Pop: warm cream and tangerine for everyday gifting.",
      "Calm: soft off-white and sage for weddings and memorials.",
      "Festive: deep forest green for Christmas and Eid.",
    ],
    bg: "#12372A",
    dark: true,
    artBg: "#7BD389",
    slot: "/Tree-growth-3.png",
  },
  {
    title: "Owner View & moderation",
    lines: [
      "See exact Naira raised, fees, and available balance in one place.",
      "Hide any unwanted ornament or message from public view in one click.",
      "Request payouts directly to your Nigerian bank account.",
    ],
    bg: "#FFF6E5",
    artBg: "#E8B4A0",
    slot: "/Security-shield.png",
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        <section className="bg-[#7BD389] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-[#111] sm:text-6xl">
              Built for gifting people actually remember.
            </h1>
            <p className="mt-4 max-w-2xl text-lg font-medium text-[#111]/85 sm:text-xl">
              Every feature is designed to make sending a gift effortless and keeping it
              meaningful.
            </p>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#7BD389" />

        {FEATURE_ROWS.map((row, idx) => {
          const reverse = idx % 2 === 1;
          return (
            <section
              key={row.title}
              className="grove-section border-b-[2.5px] border-[#111] py-16 lg:py-20"
              style={{
                backgroundColor: row.bg,
                color: row.dark ? "#FFF6E5" : "#111111",
              }}
            >
              <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 lg:grid-cols-12">
                <div className={`space-y-4 lg:col-span-6 ${reverse ? "lg:order-2" : ""}`}>
                  <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {row.title}
                  </h2>
                  <ul className="space-y-2.5 text-base font-medium leading-relaxed opacity-90 sm:text-lg">
                    {row.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>

                <div className={`lg:col-span-6 ${reverse ? "lg:order-1" : ""}`}>
                  <ArtSlot
                    src={row.slot}
                    alt={row.title}
                    width={720}
                    height={560}
                    slotName={row.slot}
                    blend={!row.dark}
                    className="min-h-[260px]"
                  />
                </div>
              </div>
            </section>
          );
        })}

        <section className="bg-[#FFF6E5] py-16 text-center">
          <div className="mx-auto max-w-[1200px] px-4">
            <Link
              href="/new"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-8 font-bold text-base font-extrabold text-[#111]"
            >
              Plant your tree
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
