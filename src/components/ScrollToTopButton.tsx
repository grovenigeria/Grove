"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function ScrollToTopButton() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  const isDashboardRoute =
    pathname?.startsWith("/dashboard") || pathname?.startsWith("/new");

  useEffect(() => {
    if (isDashboardRoute) {
      setVisible(false);
      return;
    }
    const onScroll = () => {
      setVisible(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isDashboardRoute]);

  if (isDashboardRoute) return null;

  function handleScrollTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label="Scroll to top"
      className={`fixed right-5 bottom-5 z-40 flex h-12 w-12 items-center justify-center rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] text-[#111] shadow-[3px_3px_0_#111] transition-[transform,opacity] duration-200 hover:bg-[#FF6B35] active:translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#12372A] focus-visible:outline-offset-2 ${
        visible
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 15V5M10 5L5 10M10 5L15 10"
          stroke="#111"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
