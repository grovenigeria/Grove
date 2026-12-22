"use client";

import { createContext, useContext, useState } from "react";
import type { PaymentProviderId } from "@/lib/env";

const PaymentProviderContext = createContext<{
  provider: PaymentProviderId;
  isTestMode: boolean;
}>({ provider: "mock", isTestMode: true });

export function PaymentConfigProvider({
  provider,
  isTestMode = false,
  children,
}: {
  provider: PaymentProviderId;
  isTestMode?: boolean;
  children: React.ReactNode;
}) {
  return (
    <PaymentProviderContext.Provider value={{ provider, isTestMode }}>
      {children}
    </PaymentProviderContext.Provider>
  );
}

export function usePaymentProvider(): PaymentProviderId {
  return useContext(PaymentProviderContext).provider;
}

export function usePaymentTestMode(): boolean {
  return useContext(PaymentProviderContext).isTestMode;
}

export function getPaymentBadgeContent(provider: PaymentProviderId): {
  isVelvPay: boolean;
  label: string;
  logoSrc: string | null;
} {
  if (provider === "velvpay") {
    return {
      isVelvPay: true,
      label: "Payments by Velv Pay",
      logoSrc: "/brand/velvpay-logo.svg",
    };
  }
  return {
    isVelvPay: false,
    label: "Paid securely online",
    logoSrc: null,
  };
}

interface PaymentBadgeProps {
  provider?: PaymentProviderId;
  tone?: "light" | "dark";
  className?: string;
}

export function PaymentBadge({
  provider,
  tone = "light",
  className = "",
}: PaymentBadgeProps) {
  const ctxProvider = usePaymentProvider();
  const activeProvider = provider ?? ctxProvider;
  const content = getPaymentBadgeContent(activeProvider);
  const [logoHidden, setLogoHidden] = useState(false);

  const textTone = tone === "dark" ? "text-[#FFF6E5]/80" : "text-[#111]/70";

  return (
    <span
      className={`inline-flex items-center gap-2 text-xs font-medium ${textTone} ${className}`}
    >
      {content.isVelvPay && content.logoSrc && !logoHidden && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={content.logoSrc}
          alt="Velv Pay"
          width={18}
          height={18}
          onError={() => setLogoHidden(true)}
          className="h-[18px] w-auto object-contain"
        />
      )}
      <span>{content.label}</span>
    </span>
  );
}
