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
import { PaymentConfigProvider } from "@/components/PaymentBadge";
import { getPaymentProvider, isPaymentTestMode } from "@/lib/env";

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

const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL || "https://grove.gifts"
).replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "Grove - Send a gift they can see",
  description:
    "Drop a gift on someone's tree. Your name and your wish hang there for good. No app, no login.",
  icons: {
    icon: [
      { url: "/icon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon.ico?v=2", sizes: "32x32" },
    ],
    apple: [{ url: "/apple-icon.png?v=2", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Grove - Send a gift they can see",
    description:
      "Drop a gift on someone's tree. Your name and your wish hang there for good. No app, no login.",
    type: "website",
    url: appUrl,
    images: [
      {
        url: `${appUrl}/opengraph-image?v=2`,
        width: 1200,
        height: 630,
        alt: "Grove - Send a gift they can see",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Grove - Send a gift they can see",
    description:
      "Drop a gift on someone's tree. Your name and your wish hang there for good. No app, no login.",
    images: [`${appUrl}/twitter-image?v=2`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const activePaymentProvider = getPaymentProvider();
  const paymentTestMode = isPaymentTestMode();
  return (
    <html
      lang="en"
      className={`${caprasimo.variable} ${figtree.variable} ${gochiHand.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FFF6E5] text-[#111]">
        <PaymentConfigProvider provider={activePaymentProvider} isTestMode={paymentTestMode}>
          <ToastProvider>
            <SmoothScrollController />
            <Suspense fallback={null}>
              <AnalyticsTracker />
            </Suspense>
            <MotionProvider>{children}</MotionProvider>
            <Suspense fallback={null}>
              <ScrollToTopButton />
            </Suspense>
            <CookieConsentBanner />
          </ToastProvider>
        </PaymentConfigProvider>
      </body>
    </html>
  );
}
