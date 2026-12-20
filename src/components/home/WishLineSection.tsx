"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BranchHeading } from "@/components/BranchHeading";

interface WishCardData {
  id: string;
  name: string;
  wish: string;
  restTilt: number;
  widthClass: string;
  bg: string;
  windMult: number;
}

const WISH_CARDS: WishCardData[] = [
  {
    id: "tunde",
    name: "Tunde",
    wish: "Happy Christmas, Mama. You carried us through every single term and never complained once.",
    restTilt: -2.2,
    widthClass: "w-[78vw] md:w-64",
    bg: "#FFF6E5",
    windMult: 0.9,
  },
  {
    id: "amaka",
    name: "Amaka",
    wish: "Thank you for believing in my code when nobody else understood what I was building.",
    restTilt: 2.4,
    widthClass: "w-[78vw] md:w-60",
    bg: "#7BD389",
    windMult: 1.12,
  },
  {
    id: "block-c",
    name: "Block C",
    wish: "From all of us at Block C! Enjoy your break and come back refreshed.",
    restTilt: -1.4,
    widthClass: "w-[78vw] md:w-68",
    bg: "#FFFFFF",
    windMult: 0.82,
  },
  {
    id: "zainab",
    name: "Zainab",
    wish: "May your new home be full of laughter, soft mornings, and peace.",
    restTilt: 2.8,
    widthClass: "w-[78vw] md:w-64",
    bg: "#E8B4A0",
    windMult: 1.05,
  },
  {
    id: "seyi",
    name: "Seyi",
    wish: "Keep making those Sunday mixes! They got me through final year.",
    restTilt: -2.5,
    widthClass: "w-[78vw] md:w-56",
    bg: "#FFF6E5",
    windMult: 1.18,
  },
];

export function WishLineSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const windRafRef = useRef<number | null>(null);
  const lastScrollLeftRef = useRef(0);
  const dragStateRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });

  const [entered, setEntered] = useState(false);
  const [paused, setPaused] = useState(false);
  const [lowFps, setLowFps] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  // Detect reduced motion
  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    });
  }, []);

  // Trigger entrance once when 25% visible
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => setEntered(true));
      return;
    }

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
          setEntered(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Mobile FPS guard (<768px): disable drift if FPS < 50
  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    let frames = 0;
    const start = performance.now();
    let rafId = 0;

    function tick(now: number) {
      frames += 1;
      const elapsed = now - start;
      if (elapsed >= 1000) {
        const fps = (frames * 1000) / elapsed;
        if (fps < 50) {
          setLowFps(true);
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Cleanup timers/rAF on unmount
  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      if (windRafRef.current) cancelAnimationFrame(windRafRef.current);
    };
  }, []);

  function pauseDriftTemporarily() {
    setPaused(true);
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
  }

  function scheduleResumeDrift() {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      if (!expandedKey) setPaused(false);
    }, 2000);
  }

  // Wind rAF loop: only active while horizontal scroll/drag is moving
  function triggerWindLoop() {
    if (reducedMotion || windRafRef.current) return;
    let idleFrames = 0;
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

    function step() {
      const scroller = scrollerRef.current;
      if (!scroller) {
        windRafRef.current = null;
        return;
      }
      const current = scroller.scrollLeft;
      const velocity = current - lastScrollLeftRef.current;
      lastScrollLeftRef.current = current;

      if (Math.abs(velocity) < 0.25) {
        idleFrames += 1;
      } else {
        idleFrames = 0;
      }

      const clampMax = isMobile ? 6 : 12;
      const scaleFactor = isMobile ? 0.01 : 0.02;

      cardRefs.current.forEach((node, idx) => {
        if (!node) return;
        const card = WISH_CARDS[idx % WISH_CARDS.length];
        const raw = velocity * scaleFactor * card.windMult * 15;
        const clamped = Math.max(-clampMax, Math.min(clampMax, raw));
        node.style.transform =
          idleFrames > 4 ? "rotate(0deg)" : `rotate(${clamped.toFixed(2)}deg)`;
      });

      if (idleFrames > 10) {
        windRafRef.current = null;
        return;
      }
      windRafRef.current = window.requestAnimationFrame(step);
    }

    windRafRef.current = window.requestAnimationFrame(step);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse") {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      dragStateRef.current = {
        active: true,
        startX: e.clientX,
        startScroll: scroller.scrollLeft,
        moved: false,
      };
    }
    pauseDriftTemporarily();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (!st.active || !scrollerRef.current) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 4) st.moved = true;
    scrollerRef.current.scrollLeft = st.startScroll - dx;
    triggerWindLoop();
  }

  function handlePointerUp() {
    dragStateRef.current.active = false;
    scheduleResumeDrift();
  }

  const allCards = [...WISH_CARDS, ...WISH_CARDS];
  const isDriftPaused = paused || lowFps || reducedMotion || expandedKey !== null;

  return (
    <section
      ref={sectionRef}
      onClick={() => {
        if (expandedKey) {
          setExpandedKey(null);
          scheduleResumeDrift();
        }
      }}
      className="grove-section relative overflow-hidden border-t-[2.5px] border-[#111] bg-[#A8D8EA] py-16 lg:py-24"
    >
      <div
        aria-hidden="true"
        className="pattern-envelopes pointer-events-none absolute inset-0 opacity-[0.05]"
      />

      <div className="relative mx-auto max-w-[1200px] px-4">
        <BranchHeading
          title="The wish line"
          subtitle="Drag or tap any card on the rope. Sample wishes from real-life moments."
          tagColor="#FF6B35"
        />
      </div>

      <div className="relative">
        {/* Sagging SVG Rope with bounce on enter */}
        <motion.div
          aria-hidden="true"
          initial={reducedMotion ? { opacity: 1 } : { scaleY: 0.7 }}
          animate={entered ? { scaleY: 1 } : { scaleY: 0.7 }}
          transition={{ type: "spring", stiffness: 260, damping: 14 }}
          style={{ transformOrigin: "top center" }}
          className="w-full"
        >
          <svg
            viewBox="0 0 1440 24"
            preserveAspectRatio="none"
            className="block h-5 w-full"
          >
            <path
              d="M0,4 Q180,18 360,6 Q540,18 720,6 Q900,18 1080,6 Q1260,18 1440,5"
              fill="none"
              stroke="#6B4A2F"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
        </motion.div>

        {/* Scrollable + Draggable Rope Track (scrollbar hidden, snap proximity) */}
        <div
          ref={scrollerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onScroll={() => {
            pauseDriftTemporarily();
            triggerWindLoop();
            scheduleResumeDrift();
          }}
          className="no-scrollbar -mt-3 cursor-grab overflow-x-auto px-4 pb-8 pt-1 active:cursor-grabbing"
          style={{ scrollSnapType: "x proximity" }}
        >
          <div className={`wish-drift-track gap-6 ${isDriftPaused ? "is-paused" : ""}`}>
            {allCards.map((card, idx) => {
              const uniqueKey = `${card.id}-${idx}`;
              const isExpanded = expandedKey === uniqueKey;
              const isDimmed = expandedKey !== null && !isExpanded;
              const isMobileHalf = typeof window !== "undefined" && window.innerWidth < 768;
              const restAngle = isMobileHalf ? card.restTilt * 0.5 : card.restTilt;
              const swingAmp = isMobileHalf ? 4 : 8;

              return (
                <div
                  key={uniqueKey}
                  style={{ scrollSnapAlign: "center" }}
                  className={`relative shrink-0 pt-3 ${card.widthClass}`}
                >
                  {/* Wind wrapper */}
                  <div
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    className="transition-transform duration-300 ease-out"
                    style={{ transformOrigin: "top center" }}
                  >
                    {/* Drop-in + Decaying Swing from Clothespin */}
                    <motion.div
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { y: -120, opacity: 0, rotate: idx % 2 === 0 ? -swingAmp : swingAmp }
                      }
                      animate={
                        entered
                          ? isExpanded
                            ? { y: -12, scale: 1.06, opacity: 1, rotate: 0 }
                            : {
                                y: 0,
                                scale: 1,
                                opacity: isDimmed ? 0.6 : 1,
                                rotate: reducedMotion
                                  ? restAngle
                                  : [
                                      idx % 2 === 0 ? -swingAmp : swingAmp,
                                      idx % 2 === 0 ? swingAmp * 0.55 : -swingAmp * 0.55,
                                      idx % 2 === 0 ? -swingAmp * 0.25 : swingAmp * 0.25,
                                      restAngle,
                                    ],
                              }
                          : {}
                      }
                      transition={
                        isExpanded
                          ? { type: "spring", stiffness: 300, damping: 22 }
                          : {
                              y: {
                                type: "spring",
                                stiffness: 220,
                                damping: 14,
                                delay: (idx % WISH_CARDS.length) * 0.09,
                              },
                              opacity: { duration: 0.2, delay: (idx % WISH_CARDS.length) * 0.09 },
                              rotate: {
                                duration: 1.4,
                                ease: "easeOut",
                                delay: (idx % WISH_CARDS.length) * 0.09 + 0.15,
                              },
                            }
                      }
                      style={{ transformOrigin: "top center" }}
                    >
                      {/* Clothespin */}
                      <div
                        aria-hidden="true"
                        className="mx-auto -mt-3 mb-1 h-6 w-3 rounded-[4px] border-[2px] border-[#111] bg-[#6B4A2F]"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragStateRef.current.moved) return;
                          setExpandedKey((prev) => (prev === uniqueKey ? null : uniqueKey));
                        }}
                        aria-expanded={isExpanded}
                        className="grove-panel w-full p-5 text-left"
                        style={{ backgroundColor: card.bg }}
                      >
                        <p
                          className={`font-hand leading-snug text-[#111] ${
                            isExpanded ? "text-[26px]" : "line-clamp-2 text-[22px]"
                          }`}
                        >
                          &ldquo;{card.wish}&rdquo;
                        </p>
                        <p className="mt-3 text-sm font-bold text-[#111]/75">
                          — {card.name}
                        </p>
                      </button>
                    </motion.div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
