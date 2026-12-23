"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { NewsletterStrip } from "@/components/NewsletterStrip";
import { PaymentBadge } from "@/components/PaymentBadge";

export function Footer() {
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "");
  const socialLinks = [
    process.env.NEXT_PUBLIC_INSTAGRAM_URL
      ? { label: "Instagram", href: process.env.NEXT_PUBLIC_INSTAGRAM_URL }
      : null,
    process.env.NEXT_PUBLIC_X_URL
      ? { label: "X", href: process.env.NEXT_PUBLIC_X_URL }
      : null,
    process.env.NEXT_PUBLIC_TIKTOK_URL
      ? { label: "TikTok", href: process.env.NEXT_PUBLIC_TIKTOK_URL }
      : null,
    whatsappNumber
      ? { label: "WhatsApp", href: `https://wa.me/${whatsappNumber}` }
      : null,
  ].filter((item): item is { label: string; href: string } => item !== null);

  return (
    <footer>
      <NewsletterStrip />

      {/* Main Band: Deep Forest Columns */}
      <div className="bg-[#12372A] text-[#FFF6E5]">
        <div className="mx-auto max-w-[1200px] px-4 py-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Brand & Social Pills */}
            <div className="space-y-5 lg:col-span-5">
              <Link href="/" aria-label="Grove home" className="inline-block">
                <Logo variant="white" size="lg" />
              </Link>
              <p className="max-w-sm text-sm font-medium leading-relaxed text-[#FFF6E5]/80">
                Turn ordinary transfers into ornaments, names, and wishes people keep. Paid
                securely online.
              </p>
              {socialLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {socialLinks.map((social) => (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border-[2px] border-[#FFF6E5]/30 px-3.5 py-1.5 text-xs font-bold text-[#FFF6E5] transition-colors hover:border-[#7BD389] hover:text-[#7BD389]"
                    >
                      {social.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* 3 Clean Link Columns */}
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
              <div>
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#7BD389]">
                  Product
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm font-medium text-[#FFF6E5]/85">
                  <li><Link href="/how-it-works" className="hover:text-[#FF6B35]">How it works</Link></li>
                  <li><Link href="/features" className="hover:text-[#FF6B35]">Features</Link></li>
                  <li><Link href="/leaderboard" className="hover:text-[#FF6B35]">Leaderboard</Link></li>
                  <li><Link href="/pricing" className="hover:text-[#FF6B35]">Pricing</Link></li>
                  <li><Link href="/demo" className="hover:text-[#FF6B35]">Live demo</Link></li>
                  <li><Link href="/new" className="hover:text-[#FF6B35]">Plant a tree</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#A8D8EA]">
                  Use Cases
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm font-medium text-[#FFF6E5]/85">
                  <li><Link href="/for-creators" className="hover:text-[#FF6B35]">For Creators</Link></li>
                  <li><Link href="/for-groups" className="hover:text-[#FF6B35]">For Groups</Link></li>
                  <li><Link href="/for-occasions" className="hover:text-[#FF6B35]">For Occasions</Link></li>
                  <li><Link href="/security" className="hover:text-[#FF6B35]">Security</Link></li>
                  <li><Link href="/faq" className="hover:text-[#FF6B35]">FAQ</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#E8B4A0]">
                  Company & Legal
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm font-medium text-[#FFF6E5]/85">
                  <li><Link href="/about" className="hover:text-[#FF6B35]">About</Link></li>
                  <li><Link href="/help" className="hover:text-[#FF6B35]">Help Center</Link></li>
                  <li><Link href="/contact" className="hover:text-[#FF6B35]">Contact</Link></li>
                  <li><Link href="/terms" className="hover:text-[#FF6B35]">Terms</Link></li>
                  <li><Link href="/privacy" className="hover:text-[#FF6B35]">Privacy</Link></li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Legal Row */}
          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#FFF6E5]/15 pt-6 text-xs font-medium text-[#FFF6E5]/65 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <span>© 2026 Grove.</span>
              <PaymentBadge tone="dark" />
              <span>• Amounts stay private by default.</span>
            </div>
            <div className="flex flex-wrap gap-5">
              <Link href="/refund-policy" className="hover:text-[#FFF6E5]">Refund Policy</Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("grove:open-cookie-settings"))}
                className="underline hover:text-[#FFF6E5]"
              >
                Cookie settings
              </button>
              <Link href="/community-guidelines" className="hover:text-[#FFF6E5]">Community Guidelines</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
