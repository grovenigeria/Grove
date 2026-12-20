"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CONSENT_KEY = "grove_analytics_consent";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(CONSENT_KEY);
    if (!saved) {
      queueMicrotask(() => setVisible(true));
    }

    const handleReopen = () => setVisible(true);
    window.addEventListener("grove:open-cookie-settings", handleReopen);
    return () => window.removeEventListener("grove:open-cookie-settings", handleReopen);
  }, []);

  if (!visible) return null;

  function choose(choice: "accepted" | "declined") {
    window.localStorage.setItem(CONSENT_KEY, choice);
    setVisible(false);
  }

  return (
    <aside
      aria-label="Cookie and analytics preferences"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-2xl rounded-[20px] border-[2.5px] border-[#111] bg-white p-4 text-[#111] shadow-[4px_4px_0_#111]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-medium leading-relaxed text-[#111]/85 sm:text-sm">
          We use strictly necessary cookies for login and payments, plus optional product
          analytics. Read our{" "}
          <Link href="/privacy" className="font-bold underline">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("declined")}
            className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5] px-3.5 py-2 text-xs font-bold"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="rounded-[12px] border-[2px] border-[#111] bg-[#7BD389] px-3.5 py-2 text-xs font-bold"
          >
            Accept
          </button>
        </div>
      </div>
    </aside>
  );
}
