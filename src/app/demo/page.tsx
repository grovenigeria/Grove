import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PublicTreeView } from "@/components/PublicTreeView";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import { getPlatformFeePercent } from "@/lib/env";

export const metadata: Metadata = {
  title: "Live Demo — Thank You, Mrs. Adeyemi | Grove",
  description:
    "Try an interactive Grove gift tree. Tap gifts to read wishes or drop a demo gift box.",
};

export default function DemoPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFF6E5]">
      <Navbar />
      <div className="border-b-[2px] border-[#111] bg-[#FFE27A] px-4 py-2.5 pt-20 text-center text-xs font-bold text-[#111] sm:text-sm">
        <span>You&apos;re viewing an interactive demo tree. </span>
        <Link href="/new" className="underline hover:text-[#12372A]">
          Plant your own tree →
        </Link>
      </div>
      <PublicTreeView
        initialPayload={DEMO_TREE_PAYLOAD}
        platformFeePercent={getPlatformFeePercent()}
      />
      <Footer />
    </div>
  );
}
