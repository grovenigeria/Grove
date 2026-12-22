"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { useToast } from "@/components/ToastProvider";

interface AppShellProps {
  children: ReactNode;
  treeSlug?: string | null;
  userEmail?: string | null;
  isAdmin?: boolean;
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
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      const nextEmail = data.user?.email ?? null;
      setEmail(nextEmail);
      if (nextEmail && !initialIsAdmin) {
        fetch("/api/auth/me", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.isAdmin) setIsAdmin(true);
          })
          .catch(() => {});
      }
    });
  }, [initialIsAdmin]);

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
    setAccountOpen(false);
    router.push("/");
    router.refresh();
  }

  const myTreeHref = treeSlug ? `/${treeSlug}` : "/new";
  const navItems = [
    { label: "My tree", href: myTreeHref, kind: "link" as const },
    { label: "Share", href: "#share", kind: "share" as const },
    { label: "Payouts", href: "/dashboard#payouts", kind: "link" as const },
    { label: "Settings", href: "/dashboard#settings", kind: "link" as const },
  ];

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111] pb-20 lg:pb-10">
      <header className="sticky top-0 z-40 border-b-[2px] border-[#111] bg-[#FFF6E5]">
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
                    className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${
                      pathname === item.href
                        ? "bg-[#7BD389] border-[2px] border-[#111]"
                        : "text-[#111] hover:bg-white"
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
              className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[#111] bg-white px-4 py-1.5 text-sm font-bold text-[#111] hover:bg-[#FFE27A] cursor-pointer"
            >
              <span>Account</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>

            {accountOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-[16px] border-[2px] border-[#111] bg-white p-1.5 shadow-[4px_4px_0_#111]">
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

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile app navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t-[2px] border-[#111] bg-[#FFF6E5] lg:hidden"
      >
        {navItems.map((item) =>
          item.kind === "share" ? (
            <button
              key={item.label}
              type="button"
              onClick={() => void handleShare()}
              className="flex min-h-[56px] items-center justify-center text-xs font-bold text-[#111]"
            >
              {item.label}
            </button>
          ) : (
            <Link
              key={item.label}
              href={item.href}
              className="flex min-h-[56px] items-center justify-center text-xs font-bold text-[#111]"
            >
              {item.label}
            </Link>
          )
        )}
      </nav>
    </div>
  );
}
