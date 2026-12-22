import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { BranchHeading } from "@/components/BranchHeading";
import { WavyDivider } from "@/components/WavyDivider";

export const metadata: Metadata = {
  title: "Grove for Creators — Turn support into a living wall",
  description:
    "Give your fans a visual, memorable way to tip you and leave notes you can actually keep.",
};

const CREATOR_WISHES = [
  { name: "Seyi", wish: "Keep making those Sunday mixes!" },
  { name: "Amaka", wish: "Your tutorials got me my first dev job." },
  { name: "Femi", wish: "Buy yourself good coffee this week!" },
];

export default function ForCreatorsPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        <section className="bg-[#FF6B35] py-16 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111] sm:text-6xl">
                A tip jar people actually enjoy dropping into.
              </h1>
              <p className="text-lg font-medium leading-relaxed text-[#111]/85 sm:text-xl">
                Put your Grove link in your bio. Fans pick an ornament, write why they love
                your work, and pay securely online in seconds—no app download needed.
              </p>
              <Link
                href="/new?purpose=support-a-creator"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FFF6E5] px-7 font-bold text-base font-extrabold text-[#111]"
              >
                Plant a creator tree
              </Link>
            </div>
            <div className="lg:col-span-5">
              <ArtSlot
                src="/Tree-growth-2.png"
                alt="Creator tree with ornaments"
                width={800}
                height={800}
                slotName="/Tree-growth-2.png"
                bgHex="#7BD389"
                className="h-[300px]"
              />
            </div>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#FF6B35" />

        <section className="bg-[#FFF6E5] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-4">
            <BranchHeading title="How it works for creators" tagColor="#FF6B35" />
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t-[2.5px] border-[#111] pt-4">
                <div className="font-display text-3xl font-extrabold text-[#FF6B35]">01</div>
                <h2 className="mt-2 font-display text-xl font-extrabold">One link in bio</h2>
                <p className="mt-1 text-base font-medium text-[#111]/80">
                  Claim grove.gifts/yourname and drop it on X, IG, TikTok, or YouTube.
                </p>
              </div>
              <div className="border-t-[2.5px] border-[#111] pt-4">
                <div className="font-display text-3xl font-extrabold text-[#FF6B35]">02</div>
                <h2 className="mt-2 font-display text-xl font-extrabold">Private amounts</h2>
                <p className="mt-1 text-base font-medium text-[#111]/80">
                  Supporters never feel awkward about small or large tips—every ornament shines equally.
                </p>
              </div>
              <div className="border-t-[2.5px] border-[#111] pt-4">
                <div className="font-display text-3xl font-extrabold text-[#FF6B35]">03</div>
                <h2 className="mt-2 font-display text-xl font-extrabold">Shareable snapshots</h2>
                <p className="mt-1 text-base font-medium text-[#111]/80">
                  Download a PNG of your tree to thank supporters on your feed.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Wish Line */}
        <section className="border-t-[2.5px] border-[#111] bg-[#A8D8EA] py-16">
          <div className="mx-auto max-w-[1200px] px-4">
            <h2 className="mb-6 font-display text-2xl font-extrabold text-[#111]">
              Sample fan wishes on the rope
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {CREATOR_WISHES.map((w, idx) => (
                <div
                  key={w.name}
                  className={`grove-panel bg-[#FFF6E5] p-5 ${idx % 2 === 0 ? "-rotate-1" : "rotate-1"}`}
                >
                  <p className="font-hand text-[24px] leading-snug text-[#111]">&ldquo;{w.wish}&rdquo;</p>
                  <p className="mt-2 text-sm font-bold text-[#FF6B35]">
                    — {w.name}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
