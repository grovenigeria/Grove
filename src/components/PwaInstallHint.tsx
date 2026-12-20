"use client";

import { useEffect, useState } from "react";

const SNOOZE_KEY = "grove_pwa_hint_snooze_until";

export function PwaInstallHint({ hasTrees }: { hasTrees: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!hasTrees) return;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window.navigator as any).standalone);
    if (isStandalone) return;

    const snoozeUntil = Number(window.localStorage.getItem(SNOOZE_KEY) || 0);
    if (Date.now() < snoozeUntil) return;

    queueMicrotask(() => setVisible(true));
  }, [hasTrees]);

  if (!visible) return null;

  function dismiss() {
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + fourteenDaysMs));
    setVisible(false);
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-[2px] border-[#111] bg-[#A8D8EA] p-4 text-[#111]">
      <div className="text-sm font-medium">
        <strong className="font-bold">Add Grove to your home screen:</strong> On iPhone/Safari tap{" "}
        <span className="font-bold">Share → Add to Home Screen</span>, or use your browser menu on
        Android.
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="rounded-[12px] border-[2px] border-[#111] bg-white px-3 py-1.5 text-xs font-bold"
      >
        Dismiss for 14 days
      </button>
    </div>
  );
}
