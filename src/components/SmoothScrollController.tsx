"use client";

import { useEffect } from "react";

/**
 * Native smooth anchor scrolling without wheel-event hijacking.
 * Keeping native compositor wheel scrolling prevents scroll-hangs when page height
 * changes dynamically (Suspense streams, tabs, accordions, or route transitions).
 */
export function SmoothScrollController() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function onAnchorClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest("a[href^='#']");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || href === "#") return;
      const dest = document.querySelector(href);
      if (dest) {
        e.preventDefault();
        (dest as HTMLElement).scrollIntoView({
          behavior: reduced ? "auto" : "smooth",
          block: "start",
        });
      }
    }

    document.addEventListener("click", onAnchorClick);
    return () => {
      document.removeEventListener("click", onAnchorClick);
    };
  }, []);

  return null;
}
