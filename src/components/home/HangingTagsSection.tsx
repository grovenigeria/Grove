"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArtSlot } from "@/components/ArtSlot";
import { BranchHeading } from "@/components/BranchHeading";

const TAGS = [
  {
    id: "thank",
    label: "Thank someone",
    title: "Say thank you so it stays.",
    body: "Teachers, mentors, bosses, or Aunties who showed up. Hang gratitude where they can read it anytime.",
    href: "/for-occasions#thank-you",
    bg: "#7BD389",
    text: "#111111",
    slot: "/Tree-growth-1.png",
    swingDur: "2.4s",
    swingDelay: "0s",
  },
  {
    id: "creators",
    label: "Creators",
    title: "A tip jar with real notes.",
    body: "Put one link in your bio. Fans drop an ornament via Paystack and leave a note you keep.",
    href: "/for-creators",
    bg: "#FF6B35",
    text: "#111111",
    slot: "/Tree-growth-2.png",
    swingDur: "3.1s",
    swingDelay: "-0.7s",
  },
  {
    id: "groups",
    label: "Group gifts",
    title: "Pool money, skip the drama.",
    body: "No chasing screenshots in WhatsApp groups. Watch the goal bar grow and everyone's name land live.",
    href: "/for-groups",
    bg: "#A8D8EA",
    text: "#111111",
    slot: "/Hero-hand-gift.png",
    swingDur: "2.7s",
    swingDelay: "-1.3s",
  },
  {
    id: "weddings",
    label: "Weddings",
    title: "Blessings & cash in one place.",
    body: "Use the Calm clay & leaf theme so guests from Lagos to London can drop gifts and prayers together.",
    href: "/for-occasions#weddings",
    bg: "#E8B4A0",
    text: "#111111",
    slot: "/Tree-growth-3.png",
    swingDur: "3.4s",
    swingDelay: "-0.4s",
  },
  {
    id: "graduations",
    label: "Graduations",
    title: "Celebrate the degree loud.",
    body: "Convocation wishes and Naira gifts from family and coursemates hanging on one keepsake tree.",
    href: "/for-occasions#graduations",
    bg: "#7BD389",
    text: "#111111",
    slot: "/Wishes-chat.png",
    swingDur: "2.9s",
    swingDelay: "-1.8s",
  },
  {
    id: "festive",
    label: "Christmas & Eid",
    title: "Seasonal gifting, no stress.",
    body: "Switch on the Forest deep-green theme for December or Eid family gifting.",
    href: "/for-occasions#christmas-eid",
    bg: "#12372A",
    text: "#FFF6E5",
    slot: "/Tree-growth-3.png",
    swingDur: "3.6s",
    swingDelay: "-1.1s",
  },
];

const ACCENT_ORNAMENTS = [
  { top: "14%", left: "16%", color: "#FF6B35" },
  { top: "24%", right: "14%", color: "#7BD389" },
  { bottom: "18%", left: "22%", color: "#A8D8EA" },
];

export function HangingTagsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const tagRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [entered, setEntered] = useState(false);
  const [inView, setInView] = useState(true);
  const [nudge, setNudge] = useState(false);
  const [lowFps, setLowFps] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const activeTag = TAGS[selectedIdx];

  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    });
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          setEntered((prev) => {
            if (!prev && typeof window !== "undefined" && window.innerWidth < 768) {
              setNudge(true);
            }
            return true;
          });
        }
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    let frames = 0;
    const start = performance.now();
    let rafId = 0;

    function tick(now: number) {
      frames += 1;
      const elapsed = now - start;
      if (elapsed >= 1000) {
        if ((frames * 1000) / elapsed < 50) setLowFps(true);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  function handleSelectTag(idx: number) {
    setSelectedIdx(idx);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      tagRefs.current[idx]?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }

  return (
    <section
      ref={sectionRef}
      className="grove-section overflow-x-clip overflow-y-visible bg-[#FFF6E5] py-14 lg:py-20"
    >
      <div className="mx-auto max-w-[1200px] overflow-x-clip overflow-y-visible px-4">
        <BranchHeading
          title="Who are you gifting?"
          subtitle="Pick a hanging tag to see how Grove fits."
          tagColor="#FF6B35"
        />

        {/* Scroller: horizontal swipe on mobile, full width on desktop */}
        <div
          className="no-scrollbar -mx-4 overflow-x-auto px-[20px] lg:mx-0 lg:overflow-visible lg:px-0"
          style={{
            scrollSnapType: "x proximity",
            scrollPaddingLeft: "20px",
            scrollPaddingRight: "20px",
          }}
        >
          {/* Track: spans full tag row so the branch covers all tags */}
          <div
            className={`relative flex w-max gap-4 pb-[32px] pt-[24px] px-[4px] lg:grid lg:w-full lg:grid-cols-6 lg:px-0 ${
              nudge && !reducedMotion ? "swipe-nudge-once" : ""
            }`}
          >
            {/* Bark Branch inside the scrolling track */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-[20px] h-[8px] rounded-full bg-[#6B4A2F]"
            />

            {TAGS.map((tag, idx) => {
              const isSelected = idx === selectedIdx;
              const isDimmed = !isSelected;
              const pauseSwing = !inView || lowFps || reducedMotion || isSelected;

              return (
                <div
                  key={tag.id}
                  style={{ scrollSnapAlign: "center" }}
                  className="relative flex shrink-0 flex-col items-center"
                >
                  {/* Drop-in + selection scale wrapper */}
                  <motion.div
                    initial={reducedMotion ? { opacity: 0 } : { y: -32, opacity: 0 }}
                    animate={
                      entered
                        ? {
                            y: isSelected ? -2 : 0,
                            scale: isSelected ? 1.05 : 1,
                            opacity: isDimmed ? 0.82 : 1,
                          }
                        : {}
                    }
                    transition={
                      isSelected
                        ? { type: "spring", stiffness: 340, damping: 20 }
                        : {
                            type: "spring",
                            stiffness: 260,
                            damping: 16,
                            delay: idx * 0.08,
                          }
                    }
                    style={{ transformOrigin: "top center" }}
                    className="w-full"
                  >
                    {/* Wrapper containing BOTH string and tag with transform-origin: top center */}
                    <div
                      style={
                        {
                          "--swing-dur": tag.swingDur,
                          "--swing-delay": tag.swingDelay,
                        } as React.CSSProperties
                      }
                      className={`tag-swing flex flex-col items-center ${
                        pauseSwing ? "is-paused" : ""
                      }`}
                    >
                      {/* 2px bark string running from branch down to tag hole */}
                      <div
                        aria-hidden="true"
                        className={`h-[36px] w-[2px] transition-colors duration-200 ${
                          isSelected ? "bg-[#FF6B35]" : "bg-[#6B4A2F]"
                        }`}
                      />

                      <button
                        ref={(el) => {
                          tagRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => handleSelectTag(idx)}
                        aria-pressed={isSelected}
                        style={{ backgroundColor: tag.bg, color: tag.text }}
                        className="flex h-[72px] min-w-[150px] flex-col items-center justify-center rounded-[20px] border-[2.5px] border-[#111] px-3 text-center lg:w-full lg:min-w-0"
                      >
                        <span
                          aria-hidden="true"
                          className="mb-1 h-2.5 w-2.5 rounded-full border-[2px] border-[#111] bg-[#FFF6E5]"
                        />
                        <span className="whitespace-nowrap font-hand text-[22px] leading-none">
                          {tag.label}
                        </span>
                      </button>
                    </div>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Open Tag Panel with Crossfading Stacked Background Layers */}
        <div className="relative mt-2 overflow-hidden rounded-[20px] border-[2.5px] border-[#111] lg:min-h-[420px]">
          {TAGS.map((tag, idx) => (
            <div
              key={tag.id}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300 ease-out"
              style={{
                backgroundColor: tag.bg,
                opacity: idx === selectedIdx ? 1 : 0,
              }}
            />
          ))}

          <div
            key={activeTag.id}
            className="relative z-10 grid h-full grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:min-h-[420px] lg:grid-cols-12"
            style={{ color: activeTag.text }}
          >
            <div className="space-y-4 lg:col-span-6">
              <motion.h3
                initial={reducedMotion ? { opacity: 0 } : { y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="font-display text-3xl font-extrabold leading-tight sm:text-4xl"
              >
                {activeTag.title}
              </motion.h3>

              <motion.p
                initial={reducedMotion ? { opacity: 0 } : { y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3, delay: 0.08, ease: "easeOut" }}
                className="max-w-xl text-base font-medium leading-relaxed opacity-90 sm:text-lg"
              >
                {activeTag.body}
              </motion.p>

              <motion.div
                initial={reducedMotion ? { opacity: 0 } : { y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.28, delay: 0.16, ease: "easeOut" }}
                className="pt-1"
              >
                <Link
                  href={activeTag.href}
                  className="nb-btn inline-flex min-h-[48px] items-center justify-center bg-[#FFF6E5] px-6 text-sm font-bold text-[#111]"
                >
                  Explore {activeTag.label}
                </Link>
              </motion.div>
            </div>

            <div className="relative mx-auto w-full max-w-[60vw] lg:col-span-6 lg:max-w-none">
              <motion.div
                initial={reducedMotion ? { opacity: 0 } : { scaleY: 0.6, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 220, damping: 18 }}
                style={{ transformOrigin: "bottom center" }}
              >
                <ArtSlot
                  src={activeTag.slot}
                  alt={activeTag.label}
                  width={720}
                  height={580}
                  slotName={activeTag.slot}
                  blend={activeTag.text === "#111111"}
                  className="mx-auto h-[220px] sm:h-[280px] lg:h-[340px]"
                />
              </motion.div>

              {!reducedMotion &&
                ACCENT_ORNAMENTS.map((orn, i) => (
                  <motion.span
                    key={i}
                    aria-hidden="true"
                    initial={{ y: -20, opacity: 0, scale: 0.6 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{
                      type: "spring",
                      stiffness: 320,
                      damping: 14,
                      delay: 0.12 + i * 0.08,
                    }}
                    className="pointer-events-none absolute hidden h-4 w-4 rounded-full border-[2px] border-[#111] sm:block"
                    style={{
                      top: orn.top,
                      left: orn.left,
                      right: orn.right,
                      bottom: orn.bottom,
                      backgroundColor: orn.color,
                    }}
                  />
                ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
