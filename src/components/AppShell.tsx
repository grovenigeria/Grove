"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { useToast } from "@/components/ToastProvider";

interface AppShellProps {
  children: ReactNode;
  treeSlug?: string | null;
  userEmail?: string | null;
  isAdmin?: boolean;
}

function SearchParamsTabSync({
  onTabChange,
}: {
  onTabChange: (tab: string) => void;
}) {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");

  useEffect(() => {
    if (tab === "share" || tab === "payouts" || tab === "settings" || tab === "tree") {
      onTabChange(tab);
      return;
    }
    const hash = typeof window !== "undefined" ? window.location.hash.replace("#", "") : "";
    if (hash === "share" || hash === "payouts" || hash === "settings") {
      onTabChange(hash);
      return;
    }
    onTabChange("tree");
  }, [onTabChange, tab]);

  return null;
}

export function AppShell({
  children,
  treeSlug = null,
  userEmail = null,
  isAdmin: initialIsAdmin = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [accountOpen, setAccountOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);
  const [email, setEmail] = useState<string | null>(userEmail);
  const [activeTab, setActiveTab] = useState("tree");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      const hash = window.location.hash.replace("#", "");
      if (tab === "share" || tab === "payouts" || tab === "settings" || tab === "tree") {
        setActiveTab(tab);
      } else if (hash === "share" || hash === "payouts" || hash === "settings") {
        setActiveTab(hash);
      } else {
        setActiveTab("tree");
      }
    };
    syncLocation();
    const onCustomTab = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (next === "share" || next === "payouts" || next === "settings" || next === "tree") {
        setActiveTab(next);
      }
    };
    window.addEventListener("hashchange", syncLocation);
    window.addEventListener("popstate", syncLocation);
    window.addEventListener("grove:dashboard-tab", onCustomTab);
    return () => {
      window.removeEventListener("hashchange", syncLocation);
      window.removeEventListener("popstate", syncLocation);
      window.removeEventListener("grove:dashboard-tab", onCustomTab);
    };
  }, [pathname]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const syncUser = (nextEmail: string | null) => {
      setEmail(nextEmail);
      if (!nextEmail) {
        setIsAdmin(false);
        return;
      }
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          setIsAdmin(Boolean(d?.isAdmin));
        })
        .catch(() => setIsAdmin(false));
    };

    supabase.auth.getUser().then(({ data }) => {
      syncUser(data.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user?.email ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  async function handleShare() {
    if (!treeSlug) {
      router.push("/new");
      return;
    }
    const url = `${window.location.origin}/${treeSlug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "My Grove Tree", url });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await navigator.clipboard.writeText(url);
    showToast("Tree link copied!", "success");
  }

  async function handleSignOut() {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    setIsAdmin(false);
    setEmail(null);
    setAccountOpen(false);
    router.push("/");
    router.refresh();
  }

  const myTreeHref = treeSlug ? "/dashboard?tab=tree" : "/new";
  const navItems = [
    { label: "My tree", href: myTreeHref, tab: "tree", kind: "link" as const, icon: "tree" as const },
    {
      label: "Share",
      href: treeSlug ? "/dashboard?tab=share" : "#share",
      tab: "share",
      kind: treeSlug ? ("link" as const) : ("share" as const),
      icon: "share" as const,
    },
    { label: "Payouts", href: "/dashboard?tab=payouts", tab: "payouts", kind: "link" as const, icon: "payouts" as const },
    { label: "Settings", href: "/dashboard?tab=settings", tab: "settings", kind: "link" as const, icon: "settings" as const },
  ];

  function handleNavClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    item: (typeof navItems)[number]
  ) {
    setActiveTab(item.tab);
    if (pathname === "/dashboard" && item.href.startsWith("/dashboard?tab=")) {
      e.preventDefault();
      window.history.replaceState(null, "", item.href);
      window.dispatchEvent(
        new CustomEvent("grove:dashboard-tab", { detail: item.tab })
      );
    }
  }
  function isTabActive(item: (typeof navItems)[number]) {
    if (pathname === "/dashboard") {
      return activeTab === item.tab;
    }
    return pathname === item.href;
  }

  function renderTabIcon(icon: (typeof navItems)[number]["icon"]) {
    switch (icon) {
      case "tree":
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3 6.5 11h3.5l-3 5h10l-3-5h3.5L12 3Z" />
            <path d="M12 16v5" />
            <path d="M8 21h8" />
          </svg>
        );
      case "share":
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
            <path d="M16 6l-4-4-4 4" />
            <path d="M12 2v13" />
          </svg>
        );
      case "payouts":
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="M3 10h18" />
            <path d="M15 14h2" />
          </svg>
        );
      case "settings":
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h8" />
            <path d="M16 7h4" />
            <circle cx="14" cy="7" r="2" />
            <path d="M4 17h4" />
            <path d="M12 17h8" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        );
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FFF6E5] text-[#111] pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-10">
      <Suspense fallback={null}>
        <SearchParamsTabSync onTabChange={setActiveTab} />
      </Suspense>
      <header className="sticky top-0 z-40 border-b-[1.5px] border-[#111] bg-[#FFF6E5]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" aria-label="Grove dashboard">
              <Logo variant="color" size="sm" />
            </Link>

            <nav aria-label="App navigation" className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) =>
                item.kind === "share" ? (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => void handleShare()}
                    className="rounded-full px-3.5 py-1.5 text-sm font-bold text-[#111] hover:bg-white cursor-pointer"
                  >
                    {item.label}
                  </button>
                ) : (
                  <Link
                    key={item.label}
                    href={item.href}
                    scroll={false}
                    onClick={(e) => handleNavClick(e, item)}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${
                      isTabActive(item)
                        ? "border border-[#12372A]/20 bg-[#7BD389]/85 text-[#111]"
                        : "text-[#111]/80 hover:bg-white hover:text-[#111]"
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </nav>
          </div>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-expanded={accountOpen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[14px] border-[1.5px] border-[#111] bg-white px-4 py-1.5 text-sm font-bold text-[#111] shadow-[3px_3px_0_#111] transition-all hover:bg-[#FAF6EE] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF6E5] cursor-pointer"
            >
              <span>Account</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>

            {accountOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-[14px] border-[1.5px] border-[#111] bg-white p-1.5 shadow-[3px_3px_0_#111]">
                {email && (
                  <div className="truncate px-3 py-1.5 text-xs font-semibold text-[#111]/60">
                    {email}
                  </div>
                )}
                <Link
                  href="/dashboard"
                  onClick={() => setAccountOpen(false)}
                  className="block rounded-[10px] px-3 py-2 text-sm font-bold hover:bg-[#FFF6E5]"
                >
                  Dashboard
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setAccountOpen(false)}
                    className="block rounded-[10px] px-3 py-2 text-sm font-bold hover:bg-[#FFE27A]"
                  >
                    Admin panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="block w-full rounded-[10px] px-3 py-2 text-left text-sm font-bold text-[#D9381E] hover:bg-[#FFF6E5] cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1120px] px-4 py-8">{children}</main>

      {/* Mobile Bottom Floating Dock */}
      <nav
        aria-label="Mobile app navigation"
        className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-4 gap-1 rounded-[14px] border-[1.5px] border-[#111] bg-white p-1.5 shadow-[3px_3px_0_#111] lg:hidden"
      >
        {navItems.map((item) => {
          const active = isTabActive(item);
          const baseClasses =
            "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[14px] px-1 text-[11px] font-bold leading-none transition-colors active:translate-y-[1px]";

          if (item.kind === "share") {
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => void handleShare()}
                className={`${baseClasses} cursor-pointer text-[#111]/80 hover:bg-[#FFF6E5] hover:text-[#111]`}
              >
                {renderTabIcon(item.icon)}
                <span>{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.label}
              href={item.href}
              scroll={false}
              onClick={(e) => handleNavClick(e, item)}
              aria-current={active ? "page" : undefined}
              className={`${baseClasses} ${
                active
                  ? "border border-[#12372A]/20 bg-[#7BD389]/85 text-[#111]"
                  : "text-[#111]/75 hover:bg-[#FFF6E5] hover:text-[#111]"
              }`}
            >
              {renderTabIcon(item.icon)}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
