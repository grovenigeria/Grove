"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { OrnamentSvg } from "@/components/OrnamentSvg";
import { TurnstileWidget } from "@/components/TurnstileWidget";

export function NewsletterStrip() {
  const sectionRef = useRef<HTMLElement>(null);

  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const [focused, setFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const [entered, setEntered] = useState(false);
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setIsDesktop(window.innerWidth >= 768);
    });

    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          setEntered(true);
        }
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    if (!email.trim() || !email.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      setShakeKey((k) => k + 1);
      return;
    }

    if (turnstileEnabled && !turnstileToken) {
      setErrorMsg("Please complete the security check and try again.");
      setShakeKey((k) => k + 1);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          json.error || "Security check failed. Please try again."
        );
        setTurnstileToken("");
        setTurnstileResetKey((k) => k + 1);
        setShakeKey((k) => k + 1);
        return;
      }

      setSubscribed(true);
      setEmail("");
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
      if (!reducedMotion) {
        confetti({
          particleCount: 40,
          spread: 65,
          origin: { y: 0.78 },
          shapes: ["circle"],
          colors: ["#12372A", "#FFF6E5", "#7BD389", "#FFE27A"],
        });
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
      setShakeKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  }

  const shouldIdleSwing =
    entered && inView && isDesktop && !focused && !subscribed && !reducedMotion;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="newsletter-heading"
      className="relative overflow-hidden border-y-[2px] border-[#111] bg-[#FF6B35] pt-[64px] pb-[56px] text-[#111]"
    >
      {/* Low-contrast repeating ornament pattern */}
      <div
        aria-hidden="true"
        className="pattern-ornaments pointer-events-none absolute inset-0 z-0 opacity-[0.14]"
      />

      {/* Desktop corner ornament illustrations (unchanged) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -left-10 z-0 hidden -rotate-12 opacity-90 md:block"
      >
        <OrnamentSvg type="leaf" size={108} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -bottom-10 z-0 hidden rotate-[14deg] opacity-90 md:block"
      >
        <OrnamentSvg type="heart" size={108} />
      </div>

      {/* Mobile corner ornament illustrations: max 56px, top-right and bottom-left, partly cut off */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-5 -right-5 z-0 rotate-12 opacity-90 md:hidden"
      >
        <OrnamentSvg type="leaf" size={54} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-5 -left-5 z-0 -rotate-12 opacity-90 md:hidden"
      >
        <OrnamentSvg type="heart" size={54} />
      </div>

      <div className="relative z-10 mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-0 px-0 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:gap-x-12 md:px-4">
        {/* Left Column */}
        <div className="min-w-0 px-5 md:px-0">
          <h2
            id="newsletter-heading"
            className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-[#111] [text-wrap:balance] [overflow-wrap:break-word] md:text-[clamp(36px,3.6vw,56px)]"
          >
            Get the next tree first.
          </h2>
          <p className="mt-3 max-w-md font-body text-[17px] leading-[1.55] font-medium text-[#111]/90 md:text-[18px]">
            New themes and product updates. One email a month, max.
          </p>

          {/* Desktop Handwritten Note (>= 1024px) directly under subline */}
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={
              entered
                ? { opacity: 1, y: 0 }
                : reducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 10 }
            }
            transition={{ duration: 0.35, delay: reducedMotion ? 0 : 0.45 }}
            className="mt-6 hidden items-center justify-between gap-3 lg:flex"
          >
            <span className="inline-block -rotate-4 font-hand text-[26px] leading-none text-[#111]">
              no spam, we promise
            </span>
            <svg
              width="112"
              height="44"
              viewBox="0 0 112 44"
              fill="none"
              aria-hidden="true"
              className="mr-3 shrink-0"
            >
              <motion.path
                d="M 4 28 C 36 40, 74 34, 104 12 M 94 10 L 105 11 L 101 22"
                stroke="#111"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={
                  entered
                    ? { pathLength: 1 }
                    : reducedMotion
                      ? { pathLength: 1 }
                      : { pathLength: 0 }
                }
                transition={{ duration: 0.55, delay: reducedMotion ? 0 : 0.55 }}
              />
            </svg>
          </motion.div>
        </div>

        {/* Mobile-only horizontal sagging rope (28px below subline, full band width) */}
        <div className="relative mt-[28px] w-full md:hidden" aria-hidden="true">
          <svg
            viewBox="0 0 400 22"
            preserveAspectRatio="none"
            className="block h-[22px] w-full overflow-visible"
          >
            {/* 3px bark-colored rope with ~6px sag */}
            <path
              d="M 6 6 Q 200 18 394 6"
              fill="none"
              stroke="#6B4A2F"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Left & right edge knots */}
            <circle cx="6" cy="6" r="4.5" fill="#6B4A2F" stroke="#111" strokeWidth="1.5" />
            <circle cx="394" cy="6" r="4.5" fill="#6B4A2F" stroke="#111" strokeWidth="1.5" />
            {/* Small clothespin / loop at center */}
            <rect
              x="195"
              y="3"
              width="10"
              height="15"
              rx="3"
              fill="#FFF6E5"
              stroke="#111"
              strokeWidth="1.8"
            />
          </svg>
        </div>

        {/* Right Column: Hanging Paper Tag */}
        <div className="relative mt-[10px] min-w-0 px-[20px] md:-mt-6 md:px-0">
          <motion.div
            key={shakeKey}
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { y: isDesktop ? -64 : -24, opacity: 0 }
            }
            animate={
              shakeKey > 0 && !reducedMotion
                ? {
                    x: [0, -8, 8, -5, 5, 0],
                    y: 0,
                    opacity: 1,
                    rotate: focused ? 0 : isDesktop ? -2 : -0.5,
                    scale: focused ? 1.02 : 1,
                  }
                : entered
                  ? {
                      y: 0,
                      opacity: 1,
                      scale: focused ? 1.02 : 1,
                      rotate: focused
                        ? 0
                        : shouldIdleSwing
                          ? [-2, 1, -2]
                          : isDesktop
                            ? -2
                            : -0.5,
                    }
                  : reducedMotion
                    ? { opacity: 1 }
                    : { y: isDesktop ? -64 : -24, opacity: 0 }
            }
            transition={
              shakeKey > 0
                ? { duration: 0.35 }
                : shouldIdleSwing
                  ? {
                      y: { type: "spring", stiffness: 220, damping: 16 },
                      opacity: { duration: 0.25 },
                      scale: { duration: 0.2 },
                      rotate: {
                        duration: 3,
                        repeat: Infinity,
                        ease: "easeInOut",
                      },
                    }
                  : {
                      y: { type: "spring", stiffness: 220, damping: 16 },
                      opacity: { duration: 0.25 },
                      scale: { duration: 0.2 },
                      rotate: { duration: 0.2 },
                    }
            }
            style={{ transformOrigin: "50% -24px" }}
            className="relative"
          >
            {/* Desktop-only long 2px bark-colored string from band top edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[96px] left-1/2 z-10 hidden h-[112px] w-[2px] -translate-x-1/2 bg-[#6B4A2F] md:block"
            />
            {/* Mobile-only short 24px string from rope clothespin down to hole circle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[14px] left-1/2 z-10 h-[30px] w-[2px] -translate-x-1/2 bg-[#6B4A2F] md:hidden"
            />

            <div className="relative rounded-[20px] border-[2.5px] border-[#111] bg-[#FFF6E5] px-6 pt-8 pb-5 shadow-[5px_5px_0_#111] sm:px-7">
              {/* Tag hole circle positioned exactly where the string ends */}
              <span
                aria-hidden="true"
                className="absolute top-[14px] left-1/2 z-20 block h-3.5 w-3.5 -translate-x-1/2 rounded-full border-[2px] border-[#111] bg-[#FF6B35]"
              />

              {subscribed ? (
                <motion.div
                  initial={reducedMotion ? { opacity: 0 } : { rotateX: 90, opacity: 0 }}
                  animate={{ rotateX: 0, opacity: 1 }}
                  transition={{ duration: reducedMotion ? 0.2 : 0.4 }}
                  className="py-4 text-center"
                  aria-live="polite"
                >
                  <motion.div
                    initial={reducedMotion ? { opacity: 1 } : { y: -24, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
                    className="mx-auto mb-2 inline-block"
                  >
                    <OrnamentSvg type="fruit" size={44} />
                  </motion.div>
                  <p className="font-hand text-[28px] leading-tight text-[#12372A]">
                    You&apos;re on the list
                  </p>
                  <p className="mt-1 font-body text-sm font-medium text-[#111]/75">
                    Check your inbox to confirm your email address.
                  </p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <label
                    htmlFor="newsletter-email"
                    className="block font-hand text-[22px] leading-none text-[#111]"
                  >
                    Your email
                  </label>

                  <div className="mt-2.5 flex flex-col gap-3 md:flex-row md:items-end">
                    <input
                      id="newsletter-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      value={email}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="you@example.com"
                      className="h-[52px] w-full min-w-0 flex-1 rounded-none border-0 border-b-[2px] border-[#111] bg-transparent px-1 font-body text-[17px] font-medium text-[#111] placeholder:text-[#111]/45 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#12372A] focus-visible:outline-offset-2 md:h-[56px]"
                    />
                    <button
                      type="submit"
                      disabled={submitting || (turnstileEnabled && !turnstileToken)}
                      className="inline-flex h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-[14px] border-[2px] border-[#111] bg-[#12372A] px-7 font-body text-base font-bold text-[#FFF6E5] shadow-[3px_3px_0_#111] transition-transform active:translate-y-0.5 disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#12372A] focus-visible:outline-offset-2 md:w-auto"
                    >
                      {submitting && (
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin rounded-full border-2 border-[#FFF6E5] border-t-transparent"
                        />
                      )}
                      <span>
                        {submitting
                          ? "Joining..."
                          : turnstileEnabled && !turnstileToken
                            ? "Verifying..."
                            : "Join"}
                      </span>
                    </button>
                  </div>

                  <TurnstileWidget
                    onVerify={(token) => {
                      setTurnstileToken(token);
                      if (token) setErrorMsg(null);
                    }}
                    onExpire={() => setErrorMsg("Security check expired, please try again.")}
                    onError={() => setErrorMsg("Security check expired, please try again.")}
                    size="flexible"
                    resetKey={turnstileResetKey}
                  />

                  <div aria-live="polite" className="min-h-[18px]">
                    {errorMsg && (
                      <p className="mt-1.5 font-body text-xs font-bold text-[#111]">
                        {errorMsg}
                      </p>
                    )}
                  </div>

                  <p className="mt-2 font-body text-xs font-medium text-[#111]/70">
                    By joining you agree to our{" "}
                    <Link
                      href="/privacy"
                      className="font-bold underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#12372A] focus-visible:outline-offset-2"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </form>
              )}
            </div>
          </motion.div>

          {/* Mobile Handwritten Note (< 768px) below the tag pointing UP */}
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={
              entered
                ? { opacity: 1, y: 0 }
                : reducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 8 }
            }
            transition={{ duration: 0.35, delay: reducedMotion ? 0 : 0.45 }}
            className="my-[20px] flex items-center justify-center gap-2 md:hidden"
          >
            <span className="inline-block -rotate-4 font-hand text-[24px] leading-none text-[#111]">
              no spam, we promise
            </span>
            <svg
              width="38"
              height="40"
              viewBox="0 0 38 40"
              fill="none"
              aria-hidden="true"
            >
              <motion.path
                d="M 8 36 C 22 30, 26 18, 22 6 M 15 12 L 22 5 L 30 12"
                stroke="#111"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={
                  entered
                    ? { pathLength: 1 }
                    : reducedMotion
                      ? { pathLength: 1 }
                      : { pathLength: 0 }
                }
                transition={{ duration: 0.55, delay: reducedMotion ? 0 : 0.55 }}
              />
            </svg>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
