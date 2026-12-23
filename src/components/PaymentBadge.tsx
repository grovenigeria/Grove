"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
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
      label: "Bank transfer via VelvPay",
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
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    if (img.naturalWidth > 0) {
      queueMicrotask(() => setLogoLoaded(true));
    } else {
      queueMicrotask(() => setLogoFailed(true));
    }
  }, [content.logoSrc]);

  const textTone = tone === "dark" ? "text-[#FFF6E5]/80" : "text-[#111]/70";

  return (
    <span
      className={`inline-flex items-center gap-2 text-xs font-medium ${textTone} ${className}`}
    >
      {content.isVelvPay && content.logoSrc && !logoFailed && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          ref={imgRef}
          src={content.logoSrc}
          alt="VelvPay"
          width={18}
          height={18}
          onLoad={() => setLogoLoaded(true)}
          onError={() => setLogoFailed(true)}
          className={logoLoaded ? "h-[18px] w-auto object-contain" : "hidden"}
        />
      )}
      <span>{content.label}</span>
    </span>
  );
}
