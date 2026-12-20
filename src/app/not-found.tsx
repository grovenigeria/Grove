import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-[1200px] px-4 py-16 lg:py-24">
        <div className="mx-auto max-w-xl text-center space-y-6">
          <div className="flex justify-center">
            <Logo variant="color" size="sm" />
          </div>
          <ArtSlot
            src="/Empty-branch-404.png"
            alt="Empty tree branch illustration"
            width={800}
            height={800}
            slotName="/Empty-branch-404.png"
            bgHex="#E8B4A0"
            className="mx-auto h-[260px]"
          />

          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            This branch is empty.
          </h1>
          <p className="text-lg font-medium text-[#111]/80">
            No ornaments here—looks like this link wandered off the compound.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-white px-6 font-bold text-base font-extrabold text-[#111]"
            >
              Back home
            </Link>
            <Link
              href="/new"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-6 font-bold text-base font-extrabold text-[#111]"
            >
              Plant a tree
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
