"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { usePaymentProvider } from "@/components/PaymentBadge";
import { formatNaira } from "@/lib/security";

function MockCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const provider = usePaymentProvider();
  const providerLabel =
    provider === "velvpay"
      ? "Velv Pay "
      : provider === "paystack"
        ? "Paystack "
        : "";
  const ref = searchParams.get("ref") || "";
  const slug = searchParams.get("slug") || "demo";
  const amount = Number(searchParams.get("amount") || 0);
  const title = searchParams.get("title") || "Grove Tree";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSimulateSuccess() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mock-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: ref,
          amount_kobo: amount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not simulate payment.");
        setLoading(false);
        return;
      }
      router.push(`/${slug}?paid=1&ref=${encodeURIComponent(ref)}`);
    } catch {
      setError("Network error.");
      setLoading(false);
    }
  }

  function handleSimulateFail() {
    router.push(`/${slug}?payment=failed`);
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="grove-panel bg-white p-6 sm:p-8 space-y-6">
        <div>
          <span className="inline-block rounded-full border-[2px] border-[#111] bg-[#A8D8EA] px-3 py-1 text-xs font-extrabold uppercase">
            Mock Payments Mode
          </span>
          <h1 className="mt-3 font-display text-3xl text-[#111]">
            Test Checkout
          </h1>
          <p className="mt-1 text-sm font-medium text-[#111]/75">
            {`Simulating ${providerLabel}checkout for `}
            <strong>{title}</strong>
          </p>
        </div>

        <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 space-y-1">
          <div className="text-xs font-bold uppercase text-[#111]/60">Amount to pay</div>
          <div className="font-body tabular-nums text-3xl font-extrabold text-[#12372A]">
            {formatNaira(amount)}
          </div>
          <div className="font-body tabular-nums text-xs font-semibold text-[#111]/65">
            Ref: {ref}
          </div>
        </div>

        {error && (
          <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleSimulateSuccess}
            className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#7BD389] px-5 text-base font-bold text-[#111]"
          >
            {loading ? "Confirming Webhook..." : "Simulate Payment Success"}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handleSimulateFail}
            className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-white px-5 text-base font-bold text-[#111]"
          >
            Simulate Payment Failed / Cancelled
          </button>
        </div>
      </div>
    </main>
  );
}

export default function MockCheckoutPage() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <Suspense fallback={<div className="p-12 text-center font-bold">Loading checkout...</div>}>
        <MockCheckoutContent />
      </Suspense>
      <Footer />
    </div>
  );
}
