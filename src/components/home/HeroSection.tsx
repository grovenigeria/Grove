"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { OrnamentSvg } from "@/components/OrnamentSvg";
import { WavyDivider } from "@/components/WavyDivider";
import type { OrnamentType } from "@/lib/types";

const SAMPLE_WISHES: {
  id: number;
  type: OrnamentType;
  name: string;
  wish: string;
  x: number;
  y: number;
}[] = [
  { id: 0, type: "heart", name: "Tunde", wish: "Happy Christmas, Mama. You carried us.", x: 300, y: 120 },
  { id: 1, type: "lantern", name: "Amaka", wish: "Thank you for believing in my code.", x: 170, y: 185 },
  { id: 2, type: "fruit", name: "Block C", wish: "From all of us at Block C!", x: 430, y: 190 },
  { id: 3, type: "leaf", name: "Zainab", wish: "May your new home be full of laughter.", x: 295, y: 215 },
  { id: 4, type: "lantern", name: "Seyi", wish: "Keep making those Sunday mixes!", x: 205, y: 290 },
  { id: 5, type: "fruit", name: "Dami", wish: "Best teacher in the whole school!", x: 395, y: 292 },
];

const DRIFTING_LEAVES = [
  { left: "58%", dur: "8.5s", delay: "0s", color: "#7BD389" },
  { left: "72%", dur: "10.5s", delay: "-3s", color: "#FF6B35" },
  { left: "84%", dur: "9.2s", delay: "-6s", color: "#E8B4A0" },
  { left: "65%", dur: "11.5s", delay: "-1.5s", color: "#7BD389" },
];

const CANOPY_PATH =
  "M 142 352 C 92 349, 54 314, 64 266 C 46 232, 56 184, 98 164 C 102 120, 142 86, 188 94 C 208 58, 254 44, 292 64 C 322 42, 372 52, 388 86 C 436 74, 484 104, 486 150 C 534 166, 554 214, 532 258 C 546 304, 514 348, 464 352 C 426 368, 372 358, 336 362 C 296 368, 256 356, 218 362 C 184 366, 160 360, 142 352 Z";

export function HeroSection() {
  const router = useRouter();
  const lastShakeRef = useRef(0);
  const dragStartRef = useRef<number | null>(null);
  const dropTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [tabHidden, setTabHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [planting, setPlanting] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const [droppedWish, setDroppedWish] = useState<{ name: string; wish: string } | null>(null);
  const [activeWishIdx, setActiveWishIdx] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    });
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      if (dropTimerRef.current) clearTimeout(dropTimerRef.current);
    };
  }, []);

  // Live slug check
  useEffect(() => {
    const clean = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (clean.length < 3) {
      queueMicrotask(() => setStatus("idle"));
      return;
    }
    queueMicrotask(() => setStatus("checking"));
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/trees?checkSlug=${encodeURIComponent(clean)}`);
        const data = await res.json();
        setStatus(data.available ? "available" : "taken");
      } catch {
        setStatus("idle");
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [slug]);

  function triggerShake() {
    const now = Date.now();
    if (now - lastShakeRef.current < 1500) return;
    lastShakeRef.current = now;
    setShakeCount((c) => c + 1);

    const pick = SAMPLE_WISHES[Math.floor(Math.random() * SAMPLE_WISHES.length)];
    setDroppedWish({ name: pick.name, wish: pick.wish });
    if (dropTimerRef.current) clearTimeout(dropTimerRef.current);
    dropTimerRef.current = setTimeout(() => {
      setDroppedWish(null);
    }, 3000);
  }

  function handlePlant(e: React.FormEvent) {
    e.preventDefault();
    const clean = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    setPlanting(true);
    setTimeout(() => {
      router.push(clean ? `/new?slug=${encodeURIComponent(clean)}` : "/new");
    }, reducedMotion ? 0 : 420);
  }

  function handleOrnamentTap(idx: number) {
    setActiveWishIdx((prev) => (prev === idx ? null : idx));
  }

  const tagDisplayName = slug.trim() || "yourname";

  return (
    <section className="relative overflow-x-clip bg-[#12372A] pt-10 text-[#FFF6E5] lg:pt-14">
      {/* Drifting leaves across the hero (paused when tab hidden) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {DRIFTING_LEAVES.map((leaf, i) => (
          <div
            key={i}
            style={
              {
                left: leaf.left,
                "--leaf-dur": leaf.dur,
                "--leaf-delay": leaf.delay,
              } as React.CSSProperties
            }
            className={`hero-leaf absolute top-6 hidden md:block ${tabHidden ? "anim-paused" : ""}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3C18 3 21 9 19 15C17 20 11 22 6 19C3 16 3 10 7 6C9 4 10.5 3 12 3Z"
                fill={leaf.color}
                stroke="#111"
                strokeWidth="2"
              />
            </svg>
          </div>
        ))}
      </div>

      <div className="relative z-10 mx-auto max-w-[1240px] px-4">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          {/* Left Column: Headline, Subline, Claim Input, Text Link */}
          <div className="space-y-5 pb-8 lg:col-span-5 lg:pb-16">
            <motion.h1
              initial={reducedMotion ? { opacity: 0 } : { y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-[clamp(44px,5.6vw,78px)] leading-[0.98] tracking-[-0.01em] text-[#FFF6E5]"
            >
              Wetin you{" "}
              <span className="relative inline-block">
                <span>carry</span>
                <motion.svg
                  initial={reducedMotion ? { opacity: 1 } : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.22, delay: 0.08, ease: "easeOut" }}
                  style={{ transformOrigin: "left center" }}
                  aria-hidden="true"
                  viewBox="0 0 220 18"
                  className="absolute -bottom-1 left-0 w-full"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M3 12 C60 4, 150 4, 217 11"
                    stroke="#FF6B35"
                    strokeWidth="6"
                    strokeLinecap="round"
                    fill="none"
                  />
                </motion.svg>
              </span>{" "}
              for me?
            </motion.h1>

            <motion.p
              initial={reducedMotion ? { opacity: 0 } : { y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.22, delay: 0.04, ease: "easeOut" }}
              className="max-w-md text-lg font-medium text-[#FFF6E5]/85"
            >
              Send a gift they can see. Your name and wish hang on their tree.
            </motion.p>

            {/* Claim-your-link Form */}
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { y: 14, scale: 0.98, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.22, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-2"
            >
              <form
                onSubmit={handlePlant}
                className="flex max-w-md flex-col gap-2 rounded-[20px] border-[2.5px] border-[#111] bg-[#FFF6E5] p-2 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center pl-3">
                  <span className="font-body tabular-nums shrink-0 text-sm font-bold text-[#111]/60">
                    grove.gifts/
                  </span>
                  <input
                    type="text"
                    aria-label="Choose your tree link"
                    value={slug}
                    onChange={(e) =>
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                    placeholder="yourname"
                    className="font-body tabular-nums min-w-0 flex-1 bg-transparent px-1 py-2 text-sm font-bold text-[#111] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="nb-btn min-h-[48px] shrink-0 bg-[#FF6B35] px-6 text-base font-bold text-[#111]"
                >
                  Plant
                </button>
              </form>

              {status !== "idle" && (
                <p className="font-body tabular-nums text-xs font-bold text-[#7BD389]">
                  {status === "checking" && "Checking link..."}
                  {status === "available" && "That link is free — tap Plant to claim it!"}
                  {status === "taken" && "Already taken — try another name."}
                </p>
              )}

              <div>
                <Link
                  href="/demo"
                  className="inline-block pt-1 text-sm font-bold text-[#7BD389] underline underline-offset-4 hover:text-[#FF6B35]"
                >
                  See a live tree
                </Link>
              </div>
            </motion.div>
          </div>

          {/* Right Column: Large Interactive Tree overflowing UPWARD, roots on ground */}
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { scaleY: 0.9, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            style={{ transformOrigin: "bottom center" }}
            className="relative lg:col-span-7"
          >
            <motion.div
              key={shakeCount}
              animate={
                planting
                  ? { scale: 1.04 }
                  : shakeCount > 0 && !reducedMotion
                  ? { rotate: [0, -2, 2, -1.2, 1.2, 0] }
                  : { scale: 1, rotate: 0 }
              }
              transition={
                planting
                  ? { type: "spring", stiffness: 260, damping: 16 }
                  : { duration: 0.55, ease: "easeOut" }
              }
              style={{ transformOrigin: "bottom center" }}
              onPointerDown={(e) => {
                dragStartRef.current = e.clientX;
              }}
              onPointerMove={(e) => {
                if (dragStartRef.current !== null && Math.abs(e.clientX - dragStartRef.current) > 14) {
                  dragStartRef.current = null;
                  triggerShake();
                }
              }}
              onPointerUp={() => {
                dragStartRef.current = null;
              }}
              className="relative -mt-10 min-h-[56vh] w-full cursor-pointer select-none sm:min-h-[70vh] lg:-mt-16"
            >
              {/* Hanging Paper Card 1: Top-Right Wish Card */}
              <motion.div
                initial={reducedMotion ? { opacity: 0 } : { y: -18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.12 }}
                className="pointer-events-none absolute right-2 top-8 z-20 sm:right-6 sm:top-12"
              >
                <div
                  style={{ "--sway-dur": "3.6s", "--sway-delay": "0s" } as React.CSSProperties}
                  className={`hero-card-sway flex flex-col items-center ${
                    tabHidden ? "anim-paused" : ""
                  }`}
                >
                  <div className="h-5 w-[2px] bg-[#6B4A2F]" />
                  <div className="max-w-[165px] rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-2.5 text-[#111] sm:max-w-[210px] sm:p-3">
                    <p className="font-hand text-[18px] leading-tight sm:text-[22px]">
                      &ldquo;Happy Christmas, Mama. You carried us.&rdquo;
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#FF6B35]">— Tunde</p>
                  </div>
                </div>
              </motion.div>

              {/* Hanging Paper Card 2: Bottom-Left Mrs. Adeyemi Card */}
              <motion.div
                initial={reducedMotion ? { opacity: 0 } : { y: -18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.16 }}
                className="pointer-events-none absolute left-1 top-28 z-20 sm:left-4 sm:top-36"
              >
                <div
                  style={{ "--sway-dur": "3.2s", "--sway-delay": "-1.2s" } as React.CSSProperties}
                  className={`hero-card-sway flex flex-col items-center ${
                    tabHidden ? "anim-paused" : ""
                  }`}
                >
                  <div className="h-5 w-[2px] bg-[#6B4A2F]" />
                  <div className="rounded-[16px] border-[2px] border-[#111] bg-[#E8B4A0] px-3 py-2 text-[#111]">
                    <div className="text-xs font-bold sm:text-sm">Thank You, Mrs. Adeyemi</div>
                    <div className="font-body tabular-nums text-[11px] font-bold text-[#12372A]">
                      6 gifts • Tap an ornament
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Interactive Live Name Tag on Branch */}
              <motion.div
                key={tagDisplayName}
                initial={reducedMotion ? { opacity: 1 } : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 340, damping: 16 }}
                style={{ transformOrigin: "top center" }}
                className="pointer-events-none absolute bottom-[36%] right-6 z-20 flex flex-col items-center sm:right-12"
              >
                <div className="h-6 w-[2px] bg-[#6B4A2F]" />
                <div
                  style={{ "--sway-dur": "3.4s", "--sway-delay": "-0.5s" } as React.CSSProperties}
                  className={`hero-card-sway flex min-w-[110px] flex-col items-center rounded-[16px] border-[2.5px] border-[#111] bg-[#7BD389] px-3 py-2 text-[#111] ${
                    tabHidden ? "anim-paused" : ""
                  }`}
                >
                  <span className="mb-1 h-2 w-2 rounded-full border-[1.5px] border-[#111] bg-[#FFF6E5]" />
                  <span className="font-hand text-[22px] leading-none">{tagDisplayName}</span>
                </div>
              </motion.div>

              {/* Dropped Wish Card from Canopy Shake (fades after 3s) */}
              <AnimatePresence>
                {droppedWish && (
                  <motion.div
                    initial={{ y: -90, opacity: 0, rotate: -6 }}
                    animate={{ y: 0, opacity: 1, rotate: -2 }}
                    exit={{ opacity: 0, y: 12 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16 }}
                    className="pointer-events-none absolute bottom-14 left-1/2 z-30 w-64 -translate-x-1/2 rounded-[18px] border-[2.5px] border-[#111] bg-[#FFF6E5] p-3.5 text-[#111]"
                  >
                    <p className="font-hand text-[22px] leading-tight">
                      &ldquo;{droppedWish.wish}&rdquo;
                    </p>
                    <p className="mt-1 text-xs font-bold text-[#FF6B35]">— {droppedWish.name}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Ornament Tap Speech Bubble */}
              <AnimatePresence>
                {activeWishIdx !== null && (
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0, y: 8 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 320, damping: 20 }}
                    className="absolute bottom-16 right-4 z-30 max-w-[250px] rounded-[18px] border-[2.5px] border-[#111] bg-white p-3.5 text-[#111]"
                  >
                    <p className="font-hand text-[22px] leading-tight">
                      &ldquo;{SAMPLE_WISHES[activeWishIdx].wish}&rdquo;
                    </p>
                    <p className="mt-1 text-xs font-bold text-[#12372A]">
                      — {SAMPLE_WISHES[activeWishIdx].name}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Hero Interactive SVG Tree */}
              <svg
                viewBox="0 0 600 500"
                className="h-full w-full"
                role="img"
                aria-label="Interactive Grove tree — tap or drag canopy to shake, tap ornaments to read wishes"
              >
                <defs>
                  <clipPath id="hero-canopy-clip">
                    <path d={CANOPY_PATH} />
                  </clipPath>
                </defs>

                {/* Trunk & Roots resting on ground */}
                <path
                  d="M270 486 C276 430, 282 370, 284 322 L248 272 L262 260 L292 296 L300 240 L315 242 L314 298 L342 262 L356 274 L320 322 C322 370, 328 430, 336 486 Z"
                  fill="#6B4A2F"
                  stroke="#111111"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path
                  d="M294 446 C295 414, 297 386, 296 360 M312 454 C311 426, 313 400, 311 378"
                  stroke="#111111"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Canopy (tap or drag to shake) */}
                <g onClick={triggerShake} className="cursor-grab active:cursor-grabbing">
                  <path d={CANOPY_PATH} fill="#111111" transform="translate(6, 6)" />
                  <path
                    d={CANOPY_PATH}
                    fill="#7BD389"
                    stroke="#111111"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                  <g clipPath="url(#hero-canopy-clip)">
                    <path
                      d="M 488 106 C 562 178, 560 332, 438 368 C 328 386, 184 378, 114 342 C 204 352, 354 338, 432 280 C 490 236, 504 160, 488 106 Z"
                      fill="#4A9E5A"
                    />
                    <path
                      d={CANOPY_PATH}
                      fill="none"
                      stroke="#111111"
                      strokeWidth="4"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>

                {/* Interactive Ornaments (drop in staggered on load) */}
                {SAMPLE_WISHES.map((item, idx) => {
                  const isActive = activeWishIdx === idx;
                  return (
                    <motion.g
                      key={item.id}
                      initial={reducedMotion ? { opacity: 0 } : { y: -36, scale: 0.7, opacity: 0 }}
                      animate={
                        planting
                          ? { y: [0, -14, 0], scale: 1, opacity: 1 }
                          : isActive
                          ? { y: 0, scale: 1.15, opacity: 1 }
                          : { y: 0, scale: 1, opacity: 1 }
                      }
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 18,
                        delay: planting ? idx * 0.03 : 0.05 + idx * 0.03,
                      }}
                      style={{ transformOrigin: `${item.x}px ${item.y}px` }}
                    >
                      <g
                        transform={`translate(${item.x - 27}, ${item.y - 27})`}
                        role="button"
                        tabIndex={0}
                        aria-label={`Read wish from ${item.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOrnamentTap(idx);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleOrnamentTap(idx);
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <rect x="-4" y="-4" width="62" height="62" fill="transparent" />
                        <g
                          className={`ornament-sway ${tabHidden ? "anim-paused" : ""}`}
                          style={{ animationDelay: `${(idx % 5) * 0.35}s` }}
                        >
                          <OrnamentSvg type={item.type} size={54} />
                        </g>
                      </g>
                    </motion.g>
                  );
                })}
              </svg>
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Hand-drawn Wavy SVG Divider into Cream Hanging Tags Band */}
      <WavyDivider fillHex="#FFF6E5" bgHex="#12372A" />
    </section>
  );
}
