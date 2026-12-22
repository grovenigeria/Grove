import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LegalDocLayout, type DocSection } from "@/components/LegalDocLayout";
import { getPaymentProcessorDisplayName } from "@/lib/env";

export const metadata: Metadata = {
  title: "Privacy Policy — Grove",
  description: "How Grove handles your data, gift privacy, and payment receipts.",
};

function getPrivacySections(processorName: string): DocSection[] {
  return [
    {
      id: "data",
      title: "1. What we collect",
      paragraphs: [
        "We collect only what is needed to run your gift tree: your email address when you sign in as a tree owner, and optional receipt email addresses for givers.",
        "When you plant a tree, we store the tree title, custom slug, theme, and gift tier settings you choose.",
      ],
    },
    {
      id: "amounts",
      title: "2. Gift amount privacy",
      paragraphs: [
        "Gift amounts are hidden from public visitors by default. Public viewers only see the giver's display name (or Anonymous) and their wish.",
        "Only you, the signed-in tree owner, can see exact Naira amounts and totals inside Owner View unless you explicitly choose to make amounts public.",
      ],
    },
    {
      id: "payments",
      title: "3. Payment security",
      paragraphs: [
        `Grove never sees, handles, or stores your debit card number, CVV, or bank credentials. All checkout information is processed directly by ${processorName}.`,
        `We only store the transaction reference and confirmation status returned by ${processorName}'s verified webhook.`,
      ],
    },
    {
      id: "sharing",
      title: "4. Sub-processors & NDPA compliance",
      paragraphs: [
        "We do not sell your personal data or share your email list with advertisers. Under the Nigeria Data Protection Act (NDPA), you can accept or decline optional analytics cookies at any time using the Cookie settings link in the footer.",
        `Data is processed only by vetted infrastructure providers required to operate Grove safely: Supabase (database & authentication), Vercel (hosting & edge analytics), ${processorName} (payment processing & payouts), Upstash (rate limiting), Cloudflare Turnstile (bot protection), Sentry (error monitoring with PII scrubbing), PostHog (privacy-first product analytics when consented), and Resend (transactional email).`,
      ],
    },
    {
      id: "deletion",
      title: "5. Data deletion",
      paragraphs: [
        "You can request deletion of your account or tree data anytime by emailing hello@grove.gifts from your registered email address.",
      ],
    },
  ];
}

export default function PrivacyPage() {
  const processorName = getPaymentProcessorDisplayName();
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <LegalDocLayout
        title="Privacy Policy"
        updatedAt="Last updated: December 2026"
        sections={getPrivacySections(processorName)}
      />
      <Footer />
    </div>
  );
}
