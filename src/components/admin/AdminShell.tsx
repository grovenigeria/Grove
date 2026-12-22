"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";

export interface AdminDataset {
  role: "admin" | "support";
  adminEmail: string;
  securitySoftMode?: boolean;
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
    payment_ref: string;
    issue_type: string;
    expected_kobo: number;
    actual_kobo: number;
    detail: string | null;
    resolved: boolean;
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
  { href: "/admin", label: "Overview" },
  { href: "/admin/live", label: "Live now" },
  { href: "/admin/revenue", label: "Revenue & gifts" },
  { href: "/admin/growth", label: "Growth funnel" },
  { href: "/admin/users", label: "Users & trees" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/risk", label: "Risk & security" },
  { href: "/admin/system", label: "System" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin?days=${days}`, { cache: "no-store" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json.error || "Access denied. Admin MFA + allowlist required.");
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
  }, [days]);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  const runAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        await refresh();
      }
      return res.ok ? json : null;
    },
    [refresh]
  );

  return (
    <AdminContext.Provider value={{ data, loading, error, days, setDays, refresh, runAction }}>
      <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
        <div className="border-b-[2.5px] border-[#111] bg-[#12372A] px-4 py-3 text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <Link href="/">
                <Logo variant="white" size="sm" />
              </Link>
              <span className="rounded-full border-[2px] border-white/30 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-[#7BD389]">
                Admin {data?.role ? `· ${data.role}` : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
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
                  className={`rounded-[12px] border-[2px] px-3 py-1 text-xs font-bold ${
                    days === opt.value
                      ? "border-[#111] bg-[#FF6B35] text-[#111]"
                      : "border-white/30 bg-transparent text-white hover:bg-white/10"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <Link
                href="/dashboard"
                className="ml-2 rounded-[12px] border-[2px] border-white/30 px-3 py-1 text-xs font-bold text-white hover:bg-white/10"
              >
                Exit Admin
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[220px_1fr]">
          <aside className="flex flex-wrap gap-1.5 lg:flex-col">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-[14px] border-[2px] px-3.5 py-2.5 text-sm font-bold transition-colors ${
                    active
                      ? "border-[#111] bg-[#7BD389] text-[#111] shadow-[3px_3px_0_#111]"
                      : "border-transparent text-[#111]/75 hover:border-[#111]/20 hover:bg-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </aside>

          <main className="min-w-0">
            {data?.securitySoftMode && (
              <div className="mb-5 rounded-[16px] border-[2.5px] border-[#111] bg-[#FFE27A] px-4 py-3 text-sm font-bold text-[#111] shadow-[3px_3px_0_#111]">
                SECURITY_SOFT_MODE is ON — missing Turnstile or Upstash keys are bypassed with
                warnings. Turn off SECURITY_SOFT_MODE before production launch.
              </div>
            )}
            {loading && !data ? (
              <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-8 text-center font-bold">
                Loading admin telemetry...
              </div>
            ) : error ? (
              <div className="rounded-[20px] border-[2.5px] border-[#111] bg-[#FF6B35]/20 p-6 font-bold">
                {error}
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
