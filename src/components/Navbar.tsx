"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

const NAV_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/features", label: "Features" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/faq", label: "FAQ" },
];

export function Navbar({ overlay = false }: { overlay?: boolean }) {
  const router = useRouter();
  const [pathname, setPathname] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [adminHref, setAdminHref] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [forOpen, setForOpen] = useState(false);
  const [mobileForOpen, setMobileForOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setForOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setForOpen(false);
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  useEffect(() => {
    queueMicrotask(() => setPathname(window.location.pathname));
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const syncAccountMenu = (email: string | null) => {
      setUserEmail(email);
      if (!email) {
        setAdminHref(null);
        return;
      }
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          setAdminHref(d?.isAdmin && d?.adminHref ? String(d.adminHref) : null);
        })
        .catch(() => setAdminHref(null));
    };

    supabase.auth.getUser().then(({ data }) => {
      syncAccountMenu(data.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      syncAccountMenu(session?.user?.email ?? null);
    });
    const handleFocus = () => {
      supabase.auth.getUser().then(({ data }) => {
        syncAccountMenu(data.user?.email ?? null);
      });
    };
    window.addEventListener("focus", handleFocus);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("focus", handleFocus);
    };
  }, [pathname]);

  useEffect(() => {
    let ticking = false;
    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 24);
          ticking = false;
        });
        ticking = true;
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-150 ${
          scrolled || !overlay
            ? " bg-[#FFF6E5] py-2.5"
            : "bg-transparent py-3"
        }`}
      >
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4"
      >
        {/* Left: Grove Logo (30px height) */}
        <Link href="/" aria-label="Grove home" className="shrink-0">
          <Logo variant="color" size="nav" />
        </Link>

        {/* Center: Segmented White Pill Rail */}
        <div className="hidden items-center gap-1 rounded-full border-[2px] border-[#111] bg-white px-2 py-1 lg:flex">
          {NAV_LINKS.slice(0, 2).map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${
                  active
                    ? "bg-[#7BD389] text-[#111]"
                    : "text-[#111]/85 hover:bg-[#FFF6E5] hover:text-[#111]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {/* Use cases dropdown */}
          <div
            ref={dropdownRef}
            className="relative"
            onMouseEnter={() => setForOpen(true)}
            onMouseLeave={() => setForOpen(false)}
          >
            <button
              type="button"
              onClick={() => setForOpen((v) => !v)}
              aria-expanded={forOpen}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${
                pathname?.startsWith("/for-")
                  ? "bg-[#7BD389] text-[#111]"
                  : "text-[#111]/85 hover:bg-[#FFF6E5] hover:text-[#111]"
              }`}
            >
              <span>Use cases</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            {forOpen && (
              <div className="absolute left-0 top-full z-50 pt-2">
                <div className="w-48 rounded-[20px] border-[2px] border-[#111] bg-white p-1.5">
                  <Link
                    href="/for-creators"
                    onClick={() => setForOpen(false)}
                    className="block rounded-[14px] px-3.5 py-2 text-sm font-bold text-[#111] hover:bg-[#7BD389]"
                  >
                    For Creators
                  </Link>
                  <Link
                    href="/for-groups"
                    onClick={() => setForOpen(false)}
                    className="block rounded-[14px] px-3.5 py-2 text-sm font-bold text-[#111] hover:bg-[#A8D8EA]"
                  >
                    For Groups
                  </Link>
                  <Link
                    href="/for-occasions"
                    onClick={() => setForOpen(false)}
                    className="block rounded-[14px] px-3.5 py-2 text-sm font-bold text-[#111] hover:bg-[#E8B4A0]"
                  >
                    For Occasions
                  </Link>
                </div>
              </div>
            )}
          </div>

          {NAV_LINKS.slice(2).map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${
                  active
                    ? "bg-[#7BD389] text-[#111]"
                    : "text-[#111]/85 hover:bg-[#FFF6E5] hover:text-[#111]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Right: Auth + Forest CTA with Tangerine Arrow Badge */}
        <div className="hidden items-center gap-3 lg:flex">
          {userEmail ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[#111] bg-white px-4 py-2 text-sm font-bold text-[#111] hover:bg-[#A8D8EA]"
              >
                <span>Account</span>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              {accountMenuOpen && (
                <div className="absolute right-0 top-full z-50 pt-2">
                  <div className="w-52 rounded-[20px] border-[2px] border-[#111] bg-white p-1.5 shadow-[4px_4px_0_#111]">
                    <div className="truncate px-3.5 py-1.5 text-xs font-semibold text-[#111]/60">
                      {userEmail}
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setAccountMenuOpen(false)}
                      className="block rounded-[14px] px-3.5 py-2 text-sm font-bold text-[#111] hover:bg-[#A8D8EA]"
                    >
                      Dashboard
                    </Link>
                    {adminHref && (
                      <Link
                        href={adminHref}
                        onClick={() => setAccountMenuOpen(false)}
                        className="block rounded-[14px] px-3.5 py-2 text-sm font-bold text-[#111] hover:bg-[#FFE27A]"
                      >
                        Admin panel
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="block w-full rounded-[14px] px-3.5 py-2 text-left text-sm font-bold text-[#FF6B35] hover:bg-[#FFF6E5]"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="px-3 text-sm font-bold text-[#111] hover:text-[#FF6B35]"
            >
              Sign in
            </Link>
          )}

          <Link
            href="/new"
            className="inline-flex items-center gap-2.5 rounded-full border-[2px] border-[#111] bg-[#12372A] py-1.5 pl-4 pr-1.5 text-sm font-bold text-[#FFF6E5] transition-transform hover:-translate-y-0.5"
          >
            <span>Plant a tree</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF6B35] text-[#111]">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 8H13M13 8L9 4M13 8L9 12"
                  stroke="#111111"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </Link>
        </div>

        {/* Mobile Menu Pill */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="inline-flex h-10 items-center gap-2 rounded-full border-[2px] border-[#111] bg-white px-4 text-sm font-bold text-[#111] lg:hidden"
        >
          <span>{menuOpen ? "Close" : "Menu"}</span>
          <motion.span
            key={menuOpen ? "x" : "bars"}
            initial={{ rotate: -45, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ duration: 0.16 }}
            className="inline-flex"
          >
            {menuOpen ? (
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M4 4L14 14M14 4L4 14" stroke="#111" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M2 5H16M2 9H16M2 13H16" stroke="#111" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            )}
          </motion.span>
        </motion.button>
      </nav>

      {/* Redesigned Compact Mobile Menu Sheet with slide-down + stagger */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ y: -14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="border-b-[2.5px] bg-[#FFF6E5] px-4 py-5 lg:hidden"
          >
            <div className="mx-auto max-w-[1240px] space-y-5">
              {/* Primary 2-col Navigation Grid */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { href: "/how-it-works", label: "How it works" },
                  { href: "/features", label: "Features" },
                  { href: "/pricing", label: "Pricing" },
                  { href: "/security", label: "Security" },
                  { href: "/faq", label: "FAQ" },
                  { href: "/demo", label: "Live demo" },
                ].map((item, idx) => {
                  const active = pathname === item.href;
                  return (
                    <motion.div
                      key={item.href}
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.18, delay: 0.03 + idx * 0.025 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`block rounded-[14px] border-[2px] border-[#111] px-3.5 py-2.5 text-sm font-bold transition-colors ${
                          active ? "bg-[#7BD389] text-[#111]" : "bg-white text-[#111] hover:bg-[#FFF6E5]"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </motion.div>
                  );
                })}
              </div>

              {/* Use Cases Dropdown */}
              <motion.div
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.18, delay: 0.16 }}
              >
                <button
                  type="button"
                  onClick={() => setMobileForOpen((v) => !v)}
                  aria-expanded={mobileForOpen}
                  className="flex w-full items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-white px-3.5 py-2.5 text-sm font-bold text-[#111]"
                >
                  <span>Use cases</span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 12 12"
                    fill="none"
                    aria-hidden="true"
                    className={`transition-transform ${mobileForOpen ? "rotate-180" : ""}`}
                  >
                    <path
                      d="M3 4.5L6 7.5L9 4.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                {mobileForOpen && (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <Link
                      href="/for-creators"
                      onClick={() => {
                        setMobileForOpen(false);
                        setMenuOpen(false);
                      }}
                      className="rounded-[12px] border-[2px] border-[#111] bg-[#7BD389] px-3 py-2 text-center text-xs font-extrabold text-[#111]"
                    >
                      Creators
                    </Link>
                    <Link
                      href="/for-groups"
                      onClick={() => {
                        setMobileForOpen(false);
                        setMenuOpen(false);
                      }}
                      className="rounded-[12px] border-[2px] border-[#111] bg-[#A8D8EA] px-3 py-2 text-center text-xs font-extrabold text-[#111]"
                    >
                      Groups
                    </Link>
                    <Link
                      href="/for-occasions"
                      onClick={() => {
                        setMobileForOpen(false);
                        setMenuOpen(false);
                      }}
                      className="rounded-[12px] border-[2px] border-[#111] bg-[#E8B4A0] px-3 py-2 text-center text-xs font-extrabold text-[#111]"
                    >
                      Occasions
                    </Link>
                  </div>
                )}
              </motion.div>

              {/* Actions */}
              <motion.div
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.18, delay: 0.2 }}
                className="grid grid-cols-2 gap-2.5 border-t-[2px] border-[#111]/10 pt-4"
              >
                {userEmail ? (
                  <>
                    <Link
                      href="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[46px] items-center justify-center rounded-full border-[2px] border-[#111] bg-white text-sm font-bold text-[#111]"
                    >
                      Dashboard
                    </Link>
                    {adminHref && (
                      <Link
                        href={adminHref}
                        onClick={() => setMenuOpen(false)}
                        className="flex min-h-[46px] items-center justify-center rounded-full border-[2px] border-[#111] bg-[#FFE27A] text-sm font-bold text-[#111]"
                      >
                        Admin panel
                      </Link>
                    )}
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[46px] items-center justify-center rounded-full border-[2px] border-[#111] bg-white text-sm font-bold text-[#111]"
                  >
                    Sign in
                  </Link>
                )}
                <Link
                  href="/new"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-full border-[2px] border-[#111] bg-[#12372A] px-4 text-sm font-bold text-[#FFF6E5]"
                >
                  <span>Plant a tree</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FF6B35] text-[#111]">
                    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3 8H13M13 8L9 4M13 8L9 12"
                        stroke="#111111"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </Link>
              </motion.div>

              {/* Quiet Secondary Links */}
              <div className="flex items-center justify-center gap-5 text-xs font-bold text-[#111]/65">
                <Link href="/about" onClick={() => setMenuOpen(false)} className="hover:text-[#111]">
                  About
                </Link>
                <Link href="/help" onClick={() => setMenuOpen(false)} className="hover:text-[#111]">
                  Help
                </Link>
                <Link href="/contact" onClick={() => setMenuOpen(false)} className="hover:text-[#111]">
                  Contact
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </header>
      {!overlay && <div aria-hidden="true" className="h-[72px]" />}
    </>
  );
}
