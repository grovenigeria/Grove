"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type Lenis from "lenis";

export interface DocSection {
  id: string;
  title: string;
  paragraphs: string[];
}

interface LegalDocLayoutProps {
  title: string;
  updatedAt: string;
  sections: DocSection[];
}

export function LegalDocLayout({ title, updatedAt, sections }: LegalDocLayoutProps) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? "");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    });
  }, []);

  // Track active section with IntersectionObserver (no scroll listeners)
  useEffect(() => {
    if (typeof window === "undefined" || sections.length === 0) return;

    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  function handleSelectSection(id: string) {
    setActiveId(id);
    setMobileOpen(false);

    const target = document.getElementById(id);
    if (!target) return;

    const lenis = (window as unknown as { __groveLenis?: Lenis }).__groveLenis;
    if (lenis) {
      lenis.scrollTo(target, {
        offset: -112,
        duration: 0.9,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
    } else {
      target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    }

    if (window.location.hash !== `#${id}`) {
      window.history.pushState(null, "", `#${id}`);
    }
  }

  const activeSection = sections.find((s) => s.id === activeId) ?? sections[0];

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-12 lg:py-20">
      <div className="mb-8 lg:mb-12">
        <h1 className="font-display text-4xl tracking-tight text-[#111] sm:text-5xl">
          {title}
        </h1>
        <p className="mt-2 text-sm font-bold text-[#111]/65">{updatedAt}</p>
      </div>

      {/* Mobile Collapsed Sticky Contents Bar (< 1024px) */}
      <div className="sticky top-[68px] z-30 mb-8 lg:hidden">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-[16px] border-[2.5px] border-[#111] bg-white px-4 py-3 text-left"
          >
            <div className="min-w-0">
              <span className="mr-2 text-xs font-extrabold uppercase tracking-wider text-[#FF6B35]">
                Contents
              </span>
              <span className="truncate text-sm font-bold text-[#111]">
                {activeSection?.title}
              </span>
            </div>
            <motion.span
              animate={{ rotate: mobileOpen ? 180 : 0 }}
              transition={{ duration: 0.18 }}
              className="shrink-0"
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M4 6L8 10L12 6"
                  stroke="#111111"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.span>
          </button>

          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={reducedMotion ? { opacity: 0 } : { y: -8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { y: -8, opacity: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="absolute inset-x-0 top-full z-40 mt-2 rounded-[16px] border-[2.5px] border-[#111] bg-[#FFF6E5] p-2"
              >
                <ul className="space-y-1">
                  {sections.map((s) => {
                    const isActive = s.id === activeId;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectSection(s.id)}
                          className={`flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                            isActive
                              ? "bg-[#7BD389] text-[#111]"
                              : "text-[#111]/85 hover:bg-white"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isActive ? "bg-[#111]" : "bg-transparent"
                            }`}
                          />
                          <span>{s.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Desktop Two-Column Grid (320px left sticky Contents, right scrolling content) */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[320px_1fr] lg:gap-10">
        {/* Left Sticky Contents Card (Desktop 1024px+) */}
        <motion.aside
          initial={reducedMotion ? { opacity: 0 } : { y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="no-scrollbar hidden rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 lg:sticky lg:top-[96px] lg:block lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto"
        >
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#FF6B35]">
            Contents
          </div>
          <nav aria-label="Page contents" className="mt-4">
            <ul className="space-y-1.5">
              {sections.map((s) => {
                const isActive = s.id === activeId;
                return (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        handleSelectSection(s.id);
                      }}
                      className={`flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-sm font-bold transition-transform duration-150 ${
                        isActive
                          ? "translate-x-1 text-[#FF6B35]"
                          : "text-[#111]/80 hover:text-[#111]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full transition-opacity ${
                          isActive ? "bg-[#111] opacity-100" : "bg-[#111] opacity-0"
                        }`}
                      />
                      <span>{s.title}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </motion.aside>

        {/* Right Content Column */}
        <div className="space-y-6">
          {sections.map((s) => (
            <section
              id={s.id}
              key={s.id}
              className="scroll-mt-[112px] rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 sm:p-8"
            >
              <h2 className="font-display text-[28px] leading-[1.1] text-[#111]">
                {s.title}
              </h2>
              <div className="mt-4 space-y-3 text-base font-medium leading-relaxed text-[#111]/85">
                {s.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
