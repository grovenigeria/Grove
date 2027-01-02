"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Server,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-fetch";
import { handleClientAuthFailure } from "@/lib/auth-session";
import { ErrorState, SessionIssueBanner } from "@/components/ui/error-state";
import { Logo } from "@/components/Logo";
import { Input } from "@/components/ui/input";
import {
  AdminSkeleton,
  StatusChip,
} from "@/components/admin/ui";
import { AdminPageTransition } from "@/components/admin/motion";
import { AdminStepUpDialog } from "@/components/admin/AdminStepUpDialog";
import { useToast } from "@/components/ToastProvider";
import { buildCsv } from "@/lib/csv";
import { formatNaira } from "@/lib/security";
import { shouldCountReconciliationIssueAsSuspicious } from "@/lib/reconciliation";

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
    owner_id?: string;
    slug: string;
    title: string;
    purpose: string;
    mode: string;
    is_active: boolean;
    is_frozen: boolean;
    deleted_at?: string | null;
    created_at: string;
    users?: { id?: string; email?: string; display_name?: string; is_banned?: boolean } | null;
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
    trees?: {
      id?: string;
      owner_id?: string;
      title?: string;
      slug?: string;
      is_active?: boolean;
      is_frozen?: boolean;
      deleted_at?: string | null;
      users?: { id?: string; email?: string; display_name?: string; is_banned?: boolean } | null;
    } | null;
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
    gift_status?: string | null;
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
  const csv = buildCsv(
    headers,
    rows.map((r) => headers.map((h) => r[h]))
  );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const NAV_GROUPS = [
  {
    label: "Monitor",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/live", label: "Live now", icon: Activity },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/admin/revenue", label: "Revenue & gifts", icon: BarChart3 },
      { href: "/admin/payouts", label: "Payouts", icon: CreditCard },
      { href: "/admin/users", label: "Users & trees", icon: Users },
    ],
  },
  {
    label: "Insights & Safety",
    items: [
      { href: "/admin/growth", label: "Growth funnel", icon: TrendingUp },
      { href: "/admin/risk", label: "Risk & security", icon: ShieldAlert },
      { href: "/admin/system", label: "System", icon: Server },
    ],
  },
] as const;

const ROUTE_TITLES: Record<string, string> = {
  "/admin": "Overview",
  "/admin/live": "Live now",
  "/admin/revenue": "Revenue & gifts",
  "/admin/growth": "Growth funnel",
  "/admin/users": "Users & trees",
  "/admin/payouts": "Payouts",
  "/admin/risk": "Risk & security",
  "/admin/system": "System",
};

export function AdminDateRangeControl() {
  const { days, setDays } = useAdminData();
  const options = [
    { label: "Today", value: 1 },
    { label: "7d", value: 7 },
    { label: "30d", value: 30 },
    { label: "90d", value: 90 },
  ];

  return (
    <div
      role="group"
      aria-label="Date range"
      className="inline-flex max-w-full overflow-x-auto rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-0.5"
    >
      {options.map((opt) => {
        const active = days === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setDays(opt.value)}
            aria-pressed={active}
            className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
              active
                ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                : "text-[#111]/65 hover:text-[#111]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function AdminPageHeader({
  title,
  description,
  actions,
  showDateRange = true,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  showDateRange?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl text-[#12372A] sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-0.5 text-xs text-[#111]/65 sm:text-sm">{description}</p>
        )}
      </div>
      {(showDateRange || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {showDateRange && <AdminDateRangeControl />}
          {actions}
        </div>
      )}
    </div>
  );
}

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
  const { showToast } = useToast();
  const activeHref = activeHrefOverride ?? pathname;
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminDataset | null>(previewData ?? null);
  const [loading, setLoading] = useState(!previewData);
  const [error, setError] = useState<string | null>(null);
  const [authIssue, setAuthIssue] = useState<"transient" | "expired" | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [bellOpen, setBellOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  // Inline step-up dialog state
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const pendingActionRef = useRef<{
    payload: Record<string, unknown>;
    resolve: (value: Record<string, unknown> | null) => void;
  } | null>(null);

  const bellRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (previewData) {
      setData(previewData);
      setLoading(false);
      return;
    }
    const route =
      typeof window !== "undefined" ? window.location.pathname : "/admin";
    const supabase = createClient();

    let res = await apiFetch<AdminDataset>(`/api/admin?days=${days}`, {
      cache: "no-store",
    });

    if (!res.ok && res.error.status === 401) {
      const outcome = await handleClientAuthFailure({
        supabase,
        route,
        reason: "admin_shell_401",
      });
      if (outcome === "recovered") {
        res = await apiFetch<AdminDataset>(`/api/admin?days=${days}`, {
          cache: "no-store",
        });
      } else {
        setAuthIssue(outcome);
        setLoading(false);
        return;
      }
    }

    if (!res.ok) {
      if (res.error.status === 401) {
        setAuthIssue("expired");
      } else {
        setError(res.error.message);
      }
      setLoading(false);
      return;
    }

    setAuthIssue(null);
    setData(res.data);
    setError(null);
    setLoading(false);
  }, [days, previewData]);

  async function handleRetrySession() {
    setRetryingSession(true);
    try {
      await refresh();
    } finally {
      setRetryingSession(false);
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  // Admin-only Realtime updates for gifts, payouts, and reconciliation_issues + 15s fallback polling
  const isAdmin = data?.role === "admin";
  useEffect(() => {
    if (previewData || !isAdmin) return;
    const supabase = createClient();
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;

    function startFallbackPolling() {
      if (fallbackTimer) return;
      fallbackTimer = setInterval(() => {
        void refresh();
      }, 15_000);
    }

    function stopFallbackPolling() {
      if (!fallbackTimer) return;
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }

    if (!supabase) {
      startFallbackPolling();
      return () => stopFallbackPolling();
    }

    const channel = supabase
      .channel("admin-live-ops")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gifts" },
        () => {
          void refresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payouts" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            showToast("New payout request received.", "info");
          }
          void refresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reconciliation_issues" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as { resolved?: boolean; issue_type?: string } | undefined;
            if (row && shouldCountReconciliationIssueAsSuspicious(row)) {
              showToast("New payment flagged for review.", "error");
            }
          }
          void refresh();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          stopFallbackPolling();
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          startFallbackPolling();
        }
      });

    return () => {
      stopFallbackPolling();
      void supabase.removeChannel(channel);
    };
  }, [isAdmin, previewData, refresh, showToast]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setBellOpen(false);
        setAccountOpen(false);
        setMobileNavOpen(false);
      }
    }
    function onPointerDown(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("touchstart", onPointerDown as EventListener);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("touchstart", onPointerDown as EventListener);
    };
  }, []);

  // Close popovers/drawers on route change
  useEffect(() => {
    queueMicrotask(() => {
      setBellOpen(false);
      setAccountOpen(false);
      setMobileNavOpen(false);
    });
  }, [activeHref]);

  const executePatch = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{
      status: number;
      json: Record<string, unknown> | null;
      mappedError?: string;
    }> => {
      const res = await apiFetch<Record<string, unknown>>("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        return { status: res.status, json: res.data };
      }
      return {
        status: res.error.status,
        json: {
          error: res.error.message,
          requiresReauth: res.error.requiresReauth,
        },
        mappedError: res.error.message,
      };
    },
    []
  );

  const runAction = useCallback(
    async (payload: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
      if (previewData) return { ok: true };
      try {
        const { status, json } = await executePatch(payload);
        if (status >= 200 && status < 300) {
          if (payload.action !== "reveal_payout_bank") {
            await refresh();
            router.refresh();
          }
          return json ?? { ok: true };
        }

        if (status === 401 && json?.requiresReauth) {
          return await new Promise<Record<string, unknown> | null>((resolve) => {
            pendingActionRef.current = { payload, resolve };
            setStepUpOpen(true);
          });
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
    [executePatch, previewData, refresh]
  );

  async function handleStepUpVerified() {
    setStepUpOpen(false);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!pending) return;

    try {
      const { status, json } = await executePatch(pending.payload);
      if (status >= 200 && status < 300) {
        if (pending.payload.action !== "reveal_payout_bank") {
          await refresh();
        }
        pending.resolve(json ?? { ok: true });
      } else {
        pending.resolve({
          ok: false,
          error:
            (json as { error?: string } | null)?.error ||
            "Action failed. Please try again.",
          requiresReauth: Boolean((json as { requiresReauth?: boolean } | null)?.requiresReauth),
        });
      }
    } catch {
      pending.resolve({
        ok: false,
        error: "Network error. Please try again.",
      });
    }
  }

  function handleStepUpClose() {
    setStepUpOpen(false);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      pending.resolve({
        ok: false,
        error: "Verification cancelled.",
      });
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/");
    router.refresh();
  }

  const openNeedsReview = useMemo(
    () =>
      (data?.reconciliationIssues ?? []).filter((i) =>
        shouldCountReconciliationIssueAsSuspicious(i)
      ),
    [data]
  );
  const openReports = useMemo(
    () => (data?.reports ?? []).filter((r) => r.status === "open"),
    [data]
  );
  const pendingPayouts = useMemo(
    () => (data?.payouts ?? []).filter((p) => p.status === "pending"),
    [data]
  );

  const notificationCount =
    openNeedsReview.length + openReports.length + pendingPayouts.length;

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
    setBellOpen(false);
    setAccountOpen(false);
    if (onPreviewNavigate) {
      onPreviewNavigate(href);
    } else {
      router.push(href);
    }
  }

  const pageTitle = ROUTE_TITLES[activeHref] ?? "Admin";

  function renderNav(collapsed: boolean) {
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="space-y-5">
          <div className="flex items-center justify-between px-1">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 overflow-hidden"
              title="Grove Admin"
            >
              {collapsed ? (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FF6B35] font-display text-lg text-[#111]">
                  G
                </span>
              ) : (
                <Logo variant="white" size="sm" />
              )}
            </Link>
            {!collapsed && (
              <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FFF6E5]">
                Admin
              </span>
            )}
          </div>

          <nav aria-label="Admin navigation" className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                {!collapsed && (
                  <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#FFF6E5]/45">
                    {group.label}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeHref === item.href;
                  const badgeCount =
                    item.href === "/admin/risk"
                      ? openNeedsReview.length + openReports.length
                      : item.href === "/admin/payouts"
                        ? pendingPayouts.length
                        : 0;

                  return (
                    <button
                      key={item.href}
                      type="button"
                      title={collapsed ? item.label : undefined}
                      onClick={() => navigateTo(item.href)}
                      className={`group relative flex min-h-[44px] w-full items-center rounded-[10px] px-3 py-2 text-left text-sm font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                        collapsed ? "justify-center px-0" : "justify-between"
                      } ${
                        active
                          ? "bg-white/15 text-white font-semibold"
                          : "text-[#FFF6E5]/75 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {active && (
                        reducedMotion ? (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#FF6B35]"
                          />
                        ) : (
                          <motion.span
                            layoutId="admin-nav-active"
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#FF6B35]"
                          />
                        )
                      )}
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {!collapsed && <span>{item.label}</span>}
                      </span>
                      {!collapsed && badgeCount > 0 && (
                        <span className="rounded-full bg-[#FF6B35] px-2 py-0.5 text-[11px] font-semibold text-[#111] tabular-nums">
                          {badgeCount}
                        </span>
                      )}
                      {collapsed && badgeCount > 0 && (
                        <span
                          aria-label={`${badgeCount} open items`}
                          className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#FF6B35]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/15 pt-3">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[10px] text-xs font-medium text-[#FFF6E5]/70 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>

          <Link
            href="/dashboard"
            title="Back to owner dashboard"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-white/20 px-3 py-2 text-xs font-medium text-[#FFF6E5]/90 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Owner dashboard</span>}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminContext.Provider
      value={{ data, loading, error, days, setDays, refresh, runAction }}
    >
      <div className="min-h-screen overflow-x-hidden bg-[#FFF6E5] text-[#111] font-body">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:flex-col lg:border-r lg:border-[#1a4938] lg:bg-[#12372A] lg:p-3.5 lg:transition-all lg:duration-200 motion-reduce:transition-none ${
            sidebarCollapsed ? "lg:w-[76px]" : "lg:w-[248px]"
          }`}
        >
          {renderNav(sidebarCollapsed)}
        </aside>

        {/* Mobile Slide-In Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
          >
            <div
              className="fixed inset-0 bg-[#111]/40 backdrop-blur-[2px]"
              aria-hidden="true"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col bg-[#12372A] p-4 shadow-xl">
              <div className="mb-2 flex justify-end">
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setMobileNavOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[#FFF6E5]/80 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNav(false)}
            </div>
          </div>
        )}

        {/* Global Ctrl+K Command Palette */}
        {cmdOpen && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-[#111]/40 p-4 pt-[12vh] backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette search"
          >
            <div
              className="fixed inset-0"
              aria-hidden="true"
              onClick={() => setCmdOpen(false)}
            />
            <div className="relative z-10 w-full max-w-lg rounded-[12px] border border-[#E5DDD0] bg-white p-4 shadow-[0_12px_32px_rgba(17,17,17,0.16)]">
              <div className="flex items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#111]">
                  <Search className="h-4 w-4 text-[#12372A]" aria-hidden="true" />
                  <span>Quick search</span>
                </div>
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setCmdOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[#111]/60 hover:bg-[#FAF6EE] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <Input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search users, trees, gifts, or payouts..."
                className="h-11 rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/50 text-sm shadow-none focus-visible:ring-[#12372A]/30"
              />
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
                {cmdQuery.trim().length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#111]/55">
                    Type an email, tree slug, giver name, or bank name.
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#111]/55">
                    No matches for &ldquo;{cmdQuery}&rdquo;.
                  </p>
                ) : (
                  searchResults.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => navigateTo(item.href)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[10px] border border-[#EFE8DC] bg-white px-3 py-2 text-left hover:bg-[#FAF6EE] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#111]">
                          {item.label}
                        </div>
                        <div className="truncate text-xs text-[#111]/60">{item.sub}</div>
                      </div>
                      <StatusChip variant="info">{item.kind}</StatusChip>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Inline Step-Up Verification Dialog */}
        {stepUpOpen && (
          <AdminStepUpDialog
            open={stepUpOpen}
            adminEmail={data?.adminEmail ?? ""}
            onClose={handleStepUpClose}
            onVerified={() => void handleStepUpVerified()}
          />
        )}

        {/* Main Content Area */}
        <div
          className={`min-w-0 transition-all duration-200 motion-reduce:transition-none ${
            sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-[248px]"
          }`}
        >
          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-30 border-b border-[#E5DDD0] bg-[#FFF6E5]/95 px-4 py-2.5 backdrop-blur-xs sm:px-6">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              {/* Left: Mobile menu + Breadcrumb & Page Title */}
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Open admin menu"
                  onClick={() => setMobileNavOpen(true)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#E5DDD0] bg-white text-[#111] hover:bg-[#FAF6EE] lg:hidden cursor-pointer"
                >
                  <Menu className="h-5 w-5" />
                </button>

                <nav aria-label="Breadcrumb" className="min-w-0">
                  <ol className="flex items-center gap-1.5 text-xs text-[#111]/55">
                    <li>
                      <Link href="/admin" className="hover:text-[#111]">
                        Admin
                      </Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li className="truncate font-semibold text-[#111]">{pageTitle}</li>
                  </ol>
                </nav>
              </div>

              {/* Right: Search, Notifications Bell, Account Menu */}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Search (Ctrl+K)"
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-[10px] border border-[#E5DDD0] bg-white px-3 text-xs font-medium text-[#111]/70 shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:bg-[#FAF6EE] hover:text-[#111] cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Search…</span>
                  <kbd className="hidden sm:inline rounded border border-[#E5DDD0] bg-[#FAF6EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#111]/60">
                    Ctrl+K
                  </kbd>
                </button>

                {/* Live Notifications Bell */}
                <div className="relative" ref={bellRef}>
                  <button
                    type="button"
                    aria-label={`Notifications (${notificationCount} open)`}
                    aria-expanded={bellOpen}
                    onClick={() => {
                      setBellOpen((o) => !o);
                      setAccountOpen(false);
                    }}
                    className="relative flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] border border-[#E5DDD0] bg-white text-[#111]/80 shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:bg-[#FAF6EE] hover:text-[#111] cursor-pointer"
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    {notificationCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF6B35] px-1 text-[10px] font-bold text-[#111] tabular-nums">
                        {notificationCount > 99 ? "99+" : notificationCount}
                      </span>
                    )}
                  </button>

                  {bellOpen && (
                    <div className="fixed left-4 right-4 top-[68px] z-40 max-h-[70vh] overflow-y-auto rounded-[12px] border border-[#E5DDD0] bg-white p-3 shadow-[0_10px_30px_rgba(17,17,17,0.12)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
                      <div className="flex items-center justify-between border-b border-[#EFE8DC] pb-2">
                        <span className="text-xs font-semibold text-[#111]">
                          Notifications
                        </span>
                        <StatusChip variant={notificationCount > 0 ? "accent" : "neutral"}>
                          {notificationCount} open
                        </StatusChip>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {notificationCount === 0 ? (
                          <p className="py-4 text-center text-xs text-[#111]/55">
                            All caught up. No open alerts.
                          </p>
                        ) : (
                          <>
                            {pendingPayouts.length > 0 && (
                              <button
                                type="button"
                                onClick={() => navigateTo("/admin/payouts")}
                                className="flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-xs hover:bg-[#FAF6EE] cursor-pointer"
                              >
                                <span className="font-medium text-[#111]">
                                  Pending payouts
                                </span>
                                <StatusChip variant="warning">
                                  {pendingPayouts.length}
                                </StatusChip>
                              </button>
                            )}
                            {openNeedsReview.length > 0 && (
                              <button
                                type="button"
                                onClick={() => navigateTo("/admin/risk")}
                                className="flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-xs hover:bg-[#FAF6EE] cursor-pointer"
                              >
                                <span className="font-medium text-[#111]">
                                  Payments needing review
                                </span>
                                <StatusChip variant="danger">
                                  {openNeedsReview.length}
                                </StatusChip>
                              </button>
                            )}
                            {openReports.length > 0 && (
                              <button
                                type="button"
                                onClick={() => navigateTo("/admin/risk")}
                                className="flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-xs hover:bg-[#FAF6EE] cursor-pointer"
                              >
                                <span className="font-medium text-[#111]">
                                  Open tree reports
                                </span>
                                <StatusChip variant="warning">
                                  {openReports.length}
                                </StatusChip>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Account Menu */}
                <div className="relative" ref={accountRef}>
                  <button
                    type="button"
                    aria-label="Admin account menu"
                    aria-expanded={accountOpen}
                    onClick={() => {
                      setAccountOpen((o) => !o);
                      setBellOpen(false);
                    }}
                    className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-[10px] border border-[#E5DDD0] bg-white px-2.5 text-xs font-medium text-[#111] shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:bg-[#FAF6EE] cursor-pointer"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#12372A] text-[11px] font-bold text-[#FFF6E5]">
                      {(data?.adminEmail?.[0] ?? "A").toUpperCase()}
                    </span>
                    <span className="hidden max-w-[140px] truncate md:inline">
                      {data?.adminEmail ?? "Admin"}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#111]/55" aria-hidden="true" />
                  </button>

                  {accountOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-[12px] border border-[#E5DDD0] bg-white p-1.5 shadow-[0_10px_30px_rgba(17,17,17,0.12)]">
                      {data?.adminEmail && (
                        <div className="border-b border-[#EFE8DC] px-2.5 py-2 text-[11px] text-[#111]/60 truncate">
                          {data.adminEmail}
                        </div>
                      )}
                      <Link
                        href="/dashboard"
                        onClick={() => setAccountOpen(false)}
                        className="mt-1 flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-[8px] px-2.5 py-2 text-xs font-medium text-[#111] hover:bg-[#FAF6EE]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 text-[#12372A]" aria-hidden="true" />
                        Back to owner dashboard
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="flex min-h-[44px] sm:min-h-[36px] w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl p-4 sm:p-6">
            {authIssue && (
              <SessionIssueBanner
                variant="admin"
                mode={authIssue}
                onRetry={() => void handleRetrySession()}
                retrying={retryingSession}
                signInHref={`/login?redirectTo=${encodeURIComponent(activeHref || "/admin")}`}
              />
            )}

            {data?.securitySoftMode && (
              <div className="mb-5 rounded-[12px] border border-[#F3D299] bg-[#FEF6E6] px-4 py-3 text-xs font-medium text-[#8F5300]">
                <span className="font-semibold">SECURITY_SOFT_MODE is ON</span> — missing
                Turnstile or Upstash keys are bypassed with warnings. Turn off before
                production launch.
              </div>
            )}

            {loading && !data ? (
              <div className="space-y-5" aria-label="Loading admin view">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <AdminSkeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
                <AdminSkeleton className="h-64 w-full" />
                <AdminSkeleton className="h-48 w-full" />
              </div>
            ) : error && !data ? (
              <ErrorState
                variant="admin"
                title="Could not load admin data"
                message={error}
                onRetry={() => void refresh()}
              />
            ) : authIssue && !data ? null : (
              <AdminPageTransition key={activeHref}>{children}</AdminPageTransition>
            )}
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
