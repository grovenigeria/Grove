import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HeroSection } from "@/components/home/HeroSection";
import { HangingTagsSection } from "@/components/home/HangingTagsSection";
import { SeeItLiveSection } from "@/components/home/SeeItLiveSection";
import { TopTreesSection } from "@/components/home/TopTreesSection";
import { HomeRestSections } from "@/components/home/HomeRestSections";

export const metadata: Metadata = {
  title: "Grove — Wetin you carry for me?",
  description:
    "Send a gift they can see. Your name and wish hang on their tree. No app, no login.",
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="relative">
        <HeroSection />
        <HangingTagsSection />
        <SeeItLiveSection />
        <TopTreesSection />
        <HomeRestSections />
      </main>
      <Footer />
    </div>
  );
}
