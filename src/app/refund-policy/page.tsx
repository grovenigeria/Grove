import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LegalDocLayout, type DocSection } from "@/components/LegalDocLayout";
import { getPaymentProcessorDisplayName } from "@/lib/env";

export const metadata: Metadata = {
  title: "Refund Policy — Grove",
  description: "Grove refund and dispute policy for gifts.",
};

function getRefundSections(processorName: string): DocSection[] {
  return [
    {
      id: "voluntary",
      title: "1. Voluntary gifts",
      paragraphs: [
        `Gifts sent through Grove are voluntary transfers to the tree owner. Once a gift is confirmed by ${processorName} and credited to a tree, it cannot be reversed automatically.`,
        "Please double-check the tree name and gift amount before completing payment.",
      ],
    },
    {
      id: "duplicates",
      title: "2. Duplicate charges",
      paragraphs: [
        "If you were charged twice due to a network interruption or browser refresh, contact hello@grove.gifts with your transaction reference within 7 days.",
        `Once we verify the duplicate charge with ${processorName}, we will issue a full refund for the duplicate payment.`,
      ],
    },
    {
      id: "failed",
      title: "3. Debited without ornament",
      paragraphs: [
        `If your bank debited you but no ornament appeared on the tree, ${processorName} typically reverses unconfirmed transfers automatically within 24 hours.`,
        "If it has been more than 24 hours, send your payment reference to hello@grove.gifts and our team will reconcile it immediately.",
      ],
    },
    {
      id: "disputes",
      title: "4. Unauthorized transactions",
      paragraphs: [
        "If you suspect unauthorized use of your card or account, contact both your bank and hello@grove.gifts immediately with the payment reference.",
      ],
    },
  ];
}

export default function RefundPolicyPage() {
  const processorName = getPaymentProcessorDisplayName();
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <LegalDocLayout
        title="Refund Policy"
        updatedAt="Last updated: December 2026"
        sections={getRefundSections(processorName)}
      />
      <Footer />
    </div>
  );
}
