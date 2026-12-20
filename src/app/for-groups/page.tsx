import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { BranchHeading } from "@/components/BranchHeading";
import { WavyDivider } from "@/components/WavyDivider";

export const metadata: Metadata = {
  title: "Grove for Groups — Pool gifts without WhatsApp chaos",
  description:
    "Collect group gifts for teachers, colleagues, and friends without chasing screenshots or asking who has paid.",
};

const GROUP_WISHES = [
  { name: "Block C", wish: "From all of us at Block C! Enjoy your break." },
  { name: "JSS 3B Parents", wish: "Thank you for everything you did this term." },
  { name: "Product Team", wish: "Safe travels to London! Don't forget us." },
];

export default function ForGroupsPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main>
        <section className="bg-[#A8D8EA] py-16 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111] sm:text-6xl">
                Group gifting without &ldquo;please send your receipt.&rdquo;
              </h1>
              <p className="text-lg font-medium text-[#111]/85 sm:text-xl">
                Drop one link in the WhatsApp group. Everyone picks an ornament, signs their
                name, and watches the goal bar fill up live.
              </p>
              <Link
                href="/new?purpose=group-gift"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-7 font-bold text-base font-extrabold text-[#111]"
              >
                Start a group gift tree
              </Link>
            </div>
            <div className="lg:col-span-5">
              <ArtSlot
                src="/Hero-hand-gift.png"
                alt="Group gift tree illustration"
                width={800}
                height={800}
                slotName="/Hero-hand-gift.png"
                bgHex="#7BD389"
                className="h-[300px]"
              />
            </div>
          </div>
        </section>

        <WavyDivider fillHex="#FFF6E5" bgHex="#A8D8EA" />

        <section className="bg-[#FFF6E5] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-4">
            <BranchHeading title="How it works for groups" tagColor="#A8D8EA" />
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t-[2.5px] border-[#111] pt-4">
                <div className="font-display text-3xl font-extrabold text-[#FF6B35]">01</div>
                <h2 className="mt-2 font-display text-xl font-extrabold">Set a group goal</h2>
                <p className="mt-1 text-base font-medium text-[#111]/80">
                  Turn on the optional goal bar so everyone sees how close you are to the target.
                </p>
              </div>
              <div className="border-t-[2.5px] border-[#111] pt-4">
                <div className="font-display text-3xl font-extrabold text-[#FF6B35]">02</div>
                <h2 className="mt-2 font-display text-xl font-extrabold">Everyone signs</h2>
                <p className="mt-1 text-base font-medium text-[#111]/80">
                  Every contribution comes with a name and a message hanging on the tree.
                </p>
              </div>
              <div className="border-t-[2.5px] border-[#111] pt-4">
                <div className="font-display text-3xl font-extrabold text-[#FF6B35]">03</div>
                <h2 className="mt-2 font-display text-xl font-extrabold">Zero spreadsheets</h2>
                <p className="mt-1 text-base font-medium text-[#111]/80">
                  Paystack confirms every gift automatically and tracks your total in Owner View.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t-[2.5px] border-[#111] bg-[#E8B4A0] py-16">
          <div className="mx-auto max-w-[1200px] px-4">
            <h2 className="mb-6 font-display text-2xl font-extrabold text-[#111]">
              Sample group wishes
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {GROUP_WISHES.map((w, idx) => (
                <div
                  key={w.name}
                  className={`grove-panel bg-[#FFF6E5] p-5 ${idx % 2 === 0 ? "-rotate-1" : "rotate-1"}`}
                >
                  <p className="font-hand text-[24px] leading-snug text-[#111]">&ldquo;{w.wish}&rdquo;</p>
                  <p className="mt-2 text-sm font-bold text-[#12372A]">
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
