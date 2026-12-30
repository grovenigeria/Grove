import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LegalDocLayout, type DocSection } from "@/components/LegalDocLayout";
import { getPaymentProcessorDisplayName } from "@/lib/env";

export const metadata: Metadata = {
  title: "Terms of Service — Grove",
  description: "Terms of Service for using Grove digital gift trees.",
};

function getTermsSections(processorName: string): DocSection[] {
  return [
    {
      id: "overview",
      title: "1. Using Grove",
      paragraphs: [
        "By creating a page or sending a gift, donation, or contribution on Grove, you agree to use the platform for lawful gifting, creator support, and community fundraising.",
        "You must be at least 18 years old (or have a parent or guardian's permission) to create a page and request payouts.",
      ],
    },
    {
      id: "prohibited-uses",
      title: "2. Prohibited Uses [Lawyer Review Required]",
      paragraphs: [
        "[FLAG FOR LEGAL REVIEW: Counsel must review and finalize this Prohibited Uses section prior to launch.]",
        "You may not use Grove for fraud, deceptive or misleading appeals, impersonation, money laundering, terrorist financing, pyramid or investment schemes, illegal goods or services, or any activity that violates Nigerian law.",
        "Grove does not independently verify support or fundraiser campaigns. Misrepresenting the purpose of a campaign or diverting funds away from the stated purpose will result in immediate account suspension, frozen payouts, and reporting to relevant authorities where required.",
      ],
    },
    {
      id: "trees-and-links",
      title: "2. Custom Links & Trees",
      paragraphs: [
        "When you create a tree, you choose a custom grove.gifts link. We reserve the right to reclaim or suspend links that impersonate others, infringe trademarks, or violate our Community Guidelines.",
        "Your tree remains live so you and your friends can revisit wishes anytime, unless you request deletion.",
      ],
    },
    {
      id: "payments",
      title: "3. Payments & Fees",
      paragraphs: [
        `All payments are processed securely by ${processorName}. Grove never sees or stores your card details or bank PIN.`,
        "Grove adds a 4% platform fee per confirmed gift at checkout, so the tree owner receives 100% of the box value.",
      ],
    },
    {
      id: "payouts",
      title: "4. Payouts",
      paragraphs: [
        "Tree owners are responsible for providing accurate Nigerian bank account details when requesting payouts in Owner View.",
        `Confirmed payouts are processed via ${processorName} and typically settle within 1–2 business days.`,
      ],
    },
    {
      id: "moderation",
      title: "5. Content & Moderation",
      paragraphs: [
        "Givers are responsible for the wishes they submit. Tree owners can hide any unwanted ornament or message from public view with one click inside Owner View.",
        "We may remove content or suspend trees that violate Nigerian law or our Community Guidelines.",
      ],
    },
  ];
}

export default function TermsPage() {
  const processorName = getPaymentProcessorDisplayName();
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <LegalDocLayout
        title="Terms of Service"
        updatedAt="Last updated: December 2026"
        sections={getTermsSections(processorName)}
      />
      <Footer />
    </div>
  );
}
