import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { WavyDivider } from "@/components/WavyDivider";
import { OrnamentSvg } from "@/components/OrnamentSvg";

export const metadata: Metadata = {
  title: "About — Grove",
  description:
    "Why we built Grove: turning plain Naira bank transfers into gifts, names, and wishes people keep.",
};

const TEAM = [
  { name: "Zayd T.", role: "Product & Engineering (Placeholder)", city: "Lagos", ornament: "leaf" as const, bg: "#7BD389" },
  { name: "Adaeze N.", role: "Design & Illustration (Placeholder)", city: "Abuja", ornament: "lantern" as const, bg: "#E8B4A0" },
  { name: "Kunle O.", role: "Operations & Support (Placeholder)", city: "Lagos", ornament: "heart" as const, bg: "#A8D8EA" },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        <section className="bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h1 className="max-w-4xl font-display text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
              Bank alerts are great. Keeping the words is better.
            </h1>
            <p className="mt-6 max-w-2xl text-lg font-medium leading-relaxed text-[#111]/85 sm:text-xl">
              Every time friends or students pool money in Nigeria, half the joy gets lost in
              an SMS alert with no name and a 12-character narration. We built Grove so the
              gift and the wish stay together on a tree you can look back at.
            </p>
          </div>
        </section>

        {/* Values as 3 Big Words */}
        <section className="border-y-[2.5px] border-[#111] bg-[#12372A] py-14 text-[#FFF6E5]">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 px-4 text-center sm:grid-cols-3">
            <div className="font-display text-4xl font-extrabold text-[#7BD389] sm:text-5xl">
              Warm.
            </div>
            <div className="font-display text-4xl font-extrabold text-[#FF6B35] sm:text-5xl">
              Honest.
            </div>
            <div className="font-display text-4xl font-extrabold text-[#A8D8EA] sm:text-5xl">
              Kept.
            </div>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#12372A" />

        {/* Photo-less Team Section with Illustrated Ornament Avatars */}
        <section className="bg-[#FFF6E5] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4">
            <h2 className="mb-8 font-display text-3xl font-extrabold sm:text-4xl">
              The small team behind Grove
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {TEAM.map((m) => (
                <div
                  key={m.name}
                  className="grove-panel p-6"
                  style={{ backgroundColor: m.bg }}
                >
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[20px] border-[2.5px] border-[#111] bg-[#FFF6E5]">
                    <OrnamentSvg type={m.ornament} size={42} />
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#111]">
                    {m.name}
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#111]/80">{m.role}</div>
                  <div className="mt-2 text-xs font-bold uppercase text-[#111]/60">
                    {m.city}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10">
              <Link
                href="/new"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-7 font-bold text-base font-extrabold text-[#111]"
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
