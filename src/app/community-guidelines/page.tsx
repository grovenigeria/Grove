import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LegalDocLayout, type DocSection } from "@/components/LegalDocLayout";

export const metadata: Metadata = {
  title: "Community Guidelines — Grove",
  description: "Keep Grove kind, honest, and safe for everyone.",
};

const SECTIONS: DocSection[] = [
  {
    id: "respect",
    title: "1. Be kind",
    paragraphs: [
      "Grove is built for appreciation, celebration, and genuine support. Do not leave harassing, abusive, threatening, or hateful messages on any tree.",
      "Keep wishes warm and respectful so trees remain keepsakes people are proud to share.",
    ],
  },
  {
    id: "honesty",
    title: "2. Be honest",
    paragraphs: [
      "Do not impersonate another person, school, creator, or organization, and do not use Grove for misleading or fraudulent fundraising.",
      "Always describe clearly who the tree is for.",
    ],
  },
  {
    id: "moderation",
    title: "3. Owner moderation",
    paragraphs: [
      "Tree owners have full control over what displays publicly on their tree. You can hide any ornament or wish in one click inside Owner View.",
    ],
  },
  {
    id: "reporting",
    title: "4. Reporting abuse",
    paragraphs: [
      "If you spot an abusive tree, impersonation, or suspected scam, email hello@grove.gifts with the tree link and we will review it promptly.",
    ],
  },
];

export default function CommunityGuidelinesPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <LegalDocLayout
        title="Community Guidelines"
        updatedAt="Last updated: December 2026"
        sections={SECTIONS}
      />
      <Footer />
    </div>
  );
}
