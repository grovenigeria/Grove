import type { Metadata } from "next";
import { Suspense } from "react";
import { Caprasimo, Figtree, Gochi_Hand } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/components/MotionProvider";
import { SmoothScrollController } from "@/components/SmoothScrollController";
import { ToastProvider } from "@/components/ToastProvider";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";

const caprasimo = Caprasimo({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  adjustFontFallback: true,
});

const figtree = Figtree({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  adjustFontFallback: true,
});

const gochiHand = Gochi_Hand({
  variable: "--font-hand",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: "Grove — Wetin you carry for me?",
  description:
    "Send a gift they can see. Your name and wish hang on their tree. No app, no login.",
  openGraph: {
    title: "Grove — Wetin you carry for me?",
    description:
      "Send a gift they can see. Your name and wish hang on their tree. No app, no login.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${caprasimo.variable} ${figtree.variable} ${gochiHand.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FFF6E5] text-[#111]">
        <ToastProvider>
          <SmoothScrollController />
          <Suspense fallback={null}>
            <AnalyticsTracker />
          </Suspense>
          <MotionProvider>{children}</MotionProvider>
          <ScrollToTopButton />
          <CookieConsentBanner />
        </ToastProvider>
      </body>
    </html>
  );
}
