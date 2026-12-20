import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HowItWorksClient } from "@/components/HowItWorksClient";

export const metadata: Metadata = {
  title: "How It Works — Grove",
  description:
    "See how Grove works step by step for tree owners and gift givers. Plant a tree, share one link, and watch ornaments land live.",
};

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-[#FFF8E7] text-[#111]">
      <Navbar />
      <main>
        <HowItWorksClient />
      </main>
      <Footer />
    </div>
  );
}
