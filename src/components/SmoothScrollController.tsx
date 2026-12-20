"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Desktop-only smooth scroll with guard rails:
 * - Enabled only when (hover: hover) and (pointer: fine) and !prefers-reduced-motion
 * - Single rAF loop, pauses when tab is hidden, destroys on unmount
 * - Intercepts anchor links (href="#...") with lenis.scrollTo(1s ease-out)
 */
export function SmoothScrollController() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const isFinePointer =
      window.matchMedia("(hover: hover)").matches &&
      window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || !isFinePointer) return;

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1,
      smoothWheel: true,
      syncTouch: false,
    });

    (window as unknown as { __groveLenis?: Lenis }).__groveLenis = lenis;

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    }

    function startLoop() {
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(raf);
      }
    }

    function stopLoop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function onVisibilityChange() {
      if (document.hidden) stopLoop();
      else startLoop();
    }

    function onAnchorClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest("a[href^='#']");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || href === "#") return;
      const dest = document.querySelector(href);
      if (dest) {
        e.preventDefault();
        lenis.scrollTo(dest as HTMLElement, {
          duration: 1,
          easing: (t) => 1 - Math.pow(1 - t, 3),
        });
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("click", onAnchorClick);
    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("click", onAnchorClick);
      delete (window as unknown as { __groveLenis?: Lenis }).__groveLenis;
      lenis.destroy();
    };
  }, []);

  return null;
}
