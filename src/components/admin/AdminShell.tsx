"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Server,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SheetContent,
} from "@/components/ui/dialog";
import { formatNaira } from "@/lib/security";

export interface AdminDataset {
  role: "admin" | "support";
  adminEmail: string;
  securitySoftMode?: boolean;
  appVersion?: string;
  envChecklist?: Array<{ key: string; set: boolean }>;
  payouts: Array<{
    id: string;
    tree_id: string;
    owner_id: string;
    amount_kobo: number;
    bank_name: string;
    account_number_masked: string;
    account_name: string;
    status: "pending" | "paid" | "rejected";
    transfer_ref: string | null;
    rejection_reason: string | null;
    created_at: string;
  }>;
  trees: Array<{
    id: string;
    slug: string;
    title: string;
    purpose: string;
    mode: string;
    is_active: boolean;
    is_frozen: boolean;
    created_at: string;
    users?: { email?: string; display_name?: string; is_banned?: boolean } | null;
  }>;
  gifts: Array<{
    id: string;
    tree_id: string;
    giver_name: string;
    amount_kobo: number;
    quantity: number;
    fee_kobo: number;
    cover_fee: boolean;
    ornament_type: string;
    status: string;
    is_hidden: boolean;
    is_anonymous: boolean;
    created_at: string;
    trees?: { title?: string; slug?: string; purpose?: string } | null;
  }>;
  previousGifts?: Array<{
    amount_kobo: number;
    fee_kobo: number;
    quantity: number;
    status: string;
    created_at: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    display_name: string | null;
    is_banned: boolean;
    created_at: string;
    bank_name: string | null;
  }>;
  reports: Array<{
    id: string;
    tree_id: string;
    reason: string;
    details: string | null;
    status: string;
    created_at: string;
    trees?: { title?: string; slug?: string } | null;
  }>;
  securityEvents: Array<{
    id: string;
    event_type: string;
    severity: string;
    ip_hash: string | null;
    path: string | null;
    detail: string | null;
    created_at: string;
  }>;
  reconciliationIssues: Array<{
    id: string;
    gift_id?: string | null;
    payment_ref: string;
    velv_reference?: string | null;
    velv_transaction_id?: string | null;
    issue_type: string;
    expected_kobo: number;
    actual_kobo: number;
    detail: string | null;
    resolved: boolean;
    resolution?: string | null;
    created_at: string;
  }>;
  webhookLogs: Array<{
    id: string;
    provider: string;
    event_type: string;
    payment_ref: string | null;
    status: string;
    error_message: string | null;
    created_at: string;
  }>;
  auditLogs: Array<{
    id: string;
    actor_email: string | null;
    actor_role: string;
    action: string;
    target_type: string;
    target_id: string | null;
    created_at: string;
  }>;
  presenceActive: Array<{
    session_id: string;
    path: string;
    surface: string;
    created_at: string;
  }>;
  presenceBuckets: Array<{
    bucket_minute: string;
    concurrent_sessions: number;
    gift_link_sessions: number;
    marketing_sessions: number;
  }>;
  events: Array<{
    event_name: string;
    path: string;
    device_type: string | null;
    created_at: string;
  }>;
}

interface AdminContextValue {
  data: AdminDataset | null;
  loading: boolean;
  error: string | null;
  days: number;
  setDays: (d: number) => void;
  refresh: () => Promise<void>;
  runAction: (payload: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdminData() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdminData must be used inside AdminShell");
  return ctx;
}

export function exportCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      headers
        .map((h) => `"${String(r[h] ?? "").replaceAll('"', '""')}"`)
        .join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/live", label: "Live now", icon: Activity },
  { href: "/admin/revenue", label: "Revenue & gifts", icon: BarChart3 },
  { href: "/admin/growth", label: "Growth funnel", icon: TrendingUp },
  { href: "/admin/users", label: "Users & trees", icon: Users },
  { href: "/admin/payouts", label: "Payouts", icon: CreditCard },
  { href: "/admin/risk", label: "Risk & security", icon: ShieldAlert },
  { href: "/admin/system", label: "System", icon: Server },
] as const;

export function AdminShell({
  children,
  previewData,
  activeHrefOverride,
  onPreviewNavigate,
}: {
  children: ReactNode;
  previewData?: AdminDataset;
  activeHrefOverride?: string;
  onPreviewNavigate?: (href: string) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const activeHref = activeHrefOverride ?? pathname;
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminDataset | null>(previewData ?? null);
  const [loading, setLoading] = useState(!previewData);
  const [error, setError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  const refresh = useCallback(async () => {
    if (previewData) {
      setData(previewData);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/admin?days=${days}`, { cache: "no-store" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json.error || "Access denied. Admin session required.");
        setLoading(false);
        return;
      }
      const json: AdminDataset = await res.json();
      setData(json);
      setError(null);
    } catch {
      setError("Network error loading admin data.");
    } finally {
      setLoading(false);
    }
  }, [days, previewData]);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const runAction = useCallback(
    async (payload: Record<string, unknown>) => {
      if (previewData) return { ok: true };
      try {
        const res = await fetch("/api/admin", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (res.ok) {
          if (payload.action !== "reveal_payout_bank") {
            await refresh();
          }
          return json ?? { ok: true };
        }
        return {
          ok: false,
          error:
            (json as { error?: string } | null)?.error ||
            "Action failed. Please try again.",
          requiresReauth: Boolean((json as { requiresReauth?: boolean } | null)?.requiresReauth),
        };
      } catch {
        return {
          ok: false,
          error: "Network error. Please try again.",
        };
      }
    },
    [previewData, refresh]
  );

  async function handleSignOut() {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/");
    router.refresh();
  }

  const searchResults = useMemo(() => {
    if (!data) return [];
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return [];
    const items: Array<{ kind: string; label: string; sub: string; href: string }> = [];

    for (const u of data.users) {
      if (
        u.email.toLowerCase().includes(q) ||
        (u.display_name || "").toLowerCase().includes(q)
      ) {
        items.push({
          kind: "User",
          label: u.display_name || u.email,
          sub: u.email,
          href: "/admin/users",
        });
      }
    }
    for (const t of data.trees) {
      if (t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)) {
        items.push({
          kind: "Tree",
          label: t.title,
          sub: `grove.ng/${t.slug}`,
          href: "/admin/users",
        });
      }
    }
    for (const g of data.gifts) {
      if (
        g.giver_name.toLowerCase().includes(q) ||
        (g.trees?.title || "").toLowerCase().includes(q)
      ) {
        items.push({
          kind: "Gift",
          label: `${g.giver_name} · ${formatNaira(g.amount_kobo)}`,
          sub: g.trees?.title || g.status,
          href: "/admin/revenue",
        });
      }
    }
    for (const p of data.payouts) {
      if (
        p.account_name.toLowerCase().includes(q) ||
        p.bank_name.toLowerCase().includes(q) ||
        (p.transfer_ref || "").toLowerCase().includes(q)
      ) {
        items.push({
          kind: "Payout",
          label: `${p.account_name} · ${formatNaira(p.amount_kobo)}`,
          sub: `${p.bank_name} (${p.status})`,
          href: "/admin/payouts",
        });
      }
    }
    return items.slice(0, 10);
  }, [cmdQuery, data]);

  function navigateTo(href: string) {
    setMobileNavOpen(false);
    setCmdOpen(false);
    if (onPreviewNavigate) {
      onPreviewNavigate(href);
    } else {
      router.push(href);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link href="/" className="inline-flex items-center gap-2">
            <Logo variant="white" size="sm" />
          </Link>
          <Badge variant="success">Admin</Badge>
        </div>

        <nav aria-label="Admin navigation" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeHref === item.href;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => navigateTo(item.href)}
                className={`flex w-full items-center gap-2.5 rounded-[12px] border-[2px] px-3 py-2.5 text-left text-sm font-bold transition-all cursor-pointer ${
                  active
                    ? "border-[#111] bg-[#FF6B35] text-[#111] shadow-[3px_3px_0_#111]"
                    : "border-transparent text-[#FFF6E5]/85 hover:border-[#FFF6E5]/20 hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-white/15 pt-4">
        <Link
          href="/dashboard"
          className="flex w-full items-center justify-center rounded-[12px] border-[2px] border-white/25 px-3 py-2 text-xs font-bold text-[#FFF6E5] hover:bg-white/10"
        >
          Back to Owner Dashboard
        </Link>
      </div>
    </div>
  );

  return (
    <AdminContext.Provider value={{ data, loading, error, days, setDays, refresh, runAction }}>
      <div className="min-h-screen bg-[#FFF6E5] text-[#111] font-body">
        {/* Fixed Left Sidebar (Desktop) */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[248px] lg:flex-col lg:border-r-[2.5px] lg:border-[#111] lg:bg-[#12372A] lg:p-4">
          {sidebarContent}
        </aside>

        {/* Mobile Nav Sheet */}
        <Dialog open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent side="left" className="bg-[#12372A] text-[#FFF6E5]">
            <DialogHeader className="sr-only">
              <DialogTitle>Admin Navigation</DialogTitle>
              <DialogDescription>Navigate admin sections</DialogDescription>
            </DialogHeader>
            {sidebarContent}
          </SheetContent>
        </Dialog>

        {/* Global Ctrl+K Search Dialog */}
        <Dialog open={cmdOpen} onOpenChange={setCmdOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Quick Search</DialogTitle>
              <DialogDescription>
                Search across users, trees, gifts, and payouts.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-3 space-y-3">
              <Input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type an email, slug, giver name, or bank..."
              />
              <div className="max-h-64 space-y-1.5 overflow-y-auto">
                {cmdQuery.trim().length === 0 ? (
                  <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                    Start typing to search users, trees, gifts, or payouts.
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                    No matches for &ldquo;{cmdQuery}&rdquo;.
                  </p>
                ) : (
                  searchResults.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => navigateTo(item.href)}
                      className="flex w-full items-center justify-between rounded-[12px] border-[1.5px] border-[#111] bg-[#FFF6E5] px-3 py-2 text-left hover:bg-[#FFE27A] cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-bold">{item.label}</div>
                        <div className="text-xs text-[#111]/65">{item.sub}</div>
                      </div>
                      <Badge variant="info">{item.kind}</Badge>
                    </button>
                  ))
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Main Content Area */}
        <div className="lg:pl-[248px]">
          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-30 border-b-[2.5px] border-[#111] bg-[#FFF6E5]/95 px-4 py-3 backdrop-blur-xs sm:px-6">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="icon"
                  variant="default"
                  aria-label="Open admin menu"
                  onClick={() => setMobileNavOpen(true)}
                  className="lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </Button>

                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-[12px] border-[2px] border-[#111] bg-white px-3 text-xs font-bold text-[#111]/75 shadow-[2px_2px_0_#111] hover:bg-[#FFE27A] cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Search users, trees, gifts...</span>
                  <span className="sm:hidden">Search</span>
                  <kbd className="rounded border border-[#111]/30 bg-[#FFF6E5] px-1.5 py-0.5 text-[10px]">
                    Ctrl+K
                  </kbd>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-[12px] border-[2px] border-[#111] bg-white p-0.5">
                  {[
                    { label: "Today", value: 1 },
                    { label: "7d", value: 7 },
                    { label: "30d", value: 30 },
                    { label: "90d", value: 90 },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDays(opt.value)}
                      className={`rounded-[8px] px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        days === opt.value
                          ? "bg-[#FF6B35] text-[#111]"
                          : "text-[#111]/70 hover:bg-[#FFF6E5]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {data?.adminEmail && (
                  <Badge variant="dark" className="hidden sm:inline-flex">
                    {data.adminEmail}
                  </Badge>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl p-4 sm:p-6">
            {data?.securitySoftMode && (
              <div className="mb-5 rounded-[14px] border-[2px] border-[#111] bg-[#FFE27A] px-4 py-3 text-xs font-bold text-[#111] shadow-[3px_3px_0_#111] sm:text-sm">
                SECURITY_SOFT_MODE is ON — missing Turnstile or Upstash keys are bypassed with
                warnings. Turn off before production launch.
              </div>
            )}

            {loading && !data ? (
              <div className="space-y-5" aria-label="Loading admin view">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-28 w-full" />
                  ))}
                </div>
                <Skeleton className="h-72 w-full" />
                <Skeleton className="h-56 w-full" />
              </div>
            ) : error ? (
              <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]">
                <h2 className="font-display text-2xl text-[#D9381E]">
                  Could not load admin data
                </h2>
                <p className="mt-1 text-sm font-medium text-[#111]/75">{error}</p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="mt-4"
                  onClick={() => void refresh()}
                >
                  Retry
                </Button>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
