import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { WavyDivider } from "@/components/WavyDivider";

export const metadata: Metadata = {
  title: "Grove for Occasions — Weddings, Graduations, Celebrations & Thank-yous",
  description:
    "Collect gifts, donations and contributions with one link for weddings, graduations, celebrations, farewells, and thanking teachers or mentors.",
};

const OCCASIONS = [
  {
    id: "thank-you",
    title: "Thank a teacher or mentor",
    desc: "End of term, NYSC PPA, or a boss who had your back. Give them a tree full of thank-you notes.",
    purpose: "thank-someone",
    bg: "#7BD389",
    slot: "/Tree-growth-1.png",
  },
  {
    id: "weddings",
    title: "Weddings & engagements",
    desc: "Use the Calm theme for a clean clay-and-leaf tree where guests drop cash gifts and blessings.",
    purpose: "wedding",
    bg: "#E8B4A0",
    slot: "/Tree-growth-3.png",
  },
  {
    id: "celebrations",
    title: "Celebrations & milestones",
    desc: "Switch on the Forest deep-green theme for birthdays, family reunions, or community milestones.",
    purpose: "festive",
    bg: "#12372A",
    dark: true,
    slot: "/Tree-growth-3.png",
  },
  {
    id: "graduations",
    title: "Graduations",
    desc: "Celebrate convocation with aunts, uncles, and friends dropping wishes from anywhere in the world.",
    purpose: "graduation",
    bg: "#A8D8EA",
    slot: "/Wishes-chat.png",
  },
  {
    id: "farewells",
    title: "Farewells & send-offs",
    desc: "When a teammate or friend is relocating, collect their send-off gift and parting words in one link.",
    purpose: "other",
    bg: "#FF6B35",
    slot: "/Hero-hand-gift.png",
  },
  {
    id: "creators",
    title: "Creator milestones",
    desc: "Hit 10k subscribers or launched a new project? Let supporters hang a note on your tree.",
    purpose: "support-a-creator",
    bg: "#7BD389",
    slot: "/Tree-growth-2.png",
  },
];

export default function ForOccasionsPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        <section className="bg-[#E8B4A0] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-[#111] sm:text-6xl">
              One tree for every moment worth remembering.
            </h1>
            <p className="mt-4 max-w-2xl text-lg font-medium text-[#111]/85 sm:text-xl">
              Pick a tag to jump straight to that occasion or plant your tree right away.
            </p>

            {/* 6 Tags Landing Grid */}
            <div className="mt-8 flex flex-wrap gap-2.5">
              {OCCASIONS.map((o) => (
                <a
                  key={o.id}
                  href={`#${o.id}`}
                  className="rounded-full border-[2.5px] border-[#111] bg-[#FFF6E5] px-4 py-2 font-display text-sm font-extrabold text-[#111] hover:bg-[#7BD389]"
                >
                  {o.title}
                </a>
              ))}
            </div>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#E8B4A0" />

        <section className="bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 md:grid-cols-2">
            {OCCASIONS.map((item) => (
              <article
                id={item.id}
                key={item.id}
                className="grove-panel flex flex-col justify-between overflow-hidden p-6"
                style={{
                  backgroundColor: item.bg,
                  color: item.dark ? "#FFF6E5" : "#111111",
                }}
              >
                <div>
                  <div className="mb-5 h-52 overflow-hidden">
                    <ArtSlot
                      src={item.slot}
                      alt={item.title}
                      width={720}
                      height={560}
                      slotName={item.slot}
                      bordered={false}
                      blend={!item.dark}
                      className="h-full"
                    />
                  </div>
                  <h2 className="font-display text-2xl font-extrabold">{item.title}</h2>
                  <p className="mt-2 text-base font-medium opacity-90">{item.desc}</p>
                </div>
                <div className="mt-6">
                  <Link
                    href={`/new?purpose=${item.purpose}`}
                    className="nb-btn inline-flex min-h-[48px] items-center justify-center bg-[#FFF6E5] px-5 font-bold text-sm font-extrabold text-[#111]"
                  >
                    Plant this tree
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
