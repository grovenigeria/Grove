"use client";

import { useAdminData } from "@/components/admin/AdminShell";
import { formatNaira } from "@/lib/security";

export default function AdminRiskPage() {
  const { data, runAction } = useAdminData();

  if (!data) return null;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-[#12372A]">Risk & Security</h1>

      {/* Reports Queue */}
      <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">
          Reports Queue ({data.reports.length})
        </h2>
        <div className="mt-3 space-y-2.5">
          {data.reports.length === 0 ? (
            <p className="text-sm text-[#111]/60">No tree reports submitted.</p>
          ) : (
            data.reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#111]/15 bg-[#FFF6E5] p-3 text-sm"
              >
                <div>
                  <span className="font-bold">{r.trees?.title ?? "Tree"}</span> ·{" "}
                  <span className="uppercase text-xs font-bold text-[#FF6B35]">{r.reason}</span>
                  {r.details && <p className="mt-0.5 text-xs text-[#111]/75">{r.details}</p>}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      runAction({ action: "resolve_report", reportId: r.id, status: "resolved" })
                    }
                    className="rounded-[10px] border-[2px] border-[#111] bg-[#7BD389] px-3 py-1 text-xs font-bold"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runAction({ action: "resolve_report", reportId: r.id, status: "dismissed" })
                    }
                    className="rounded-[10px] border-[2px] border-[#111] bg-white px-3 py-1 text-xs font-bold"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Reconciliation Issues */}
      <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">
          Reconciliation Issues ({data.reconciliationIssues.length})
        </h2>
        <div className="mt-3 space-y-2">
          {data.reconciliationIssues.length === 0 ? (
            <p className="text-sm text-[#111]/60">All confirmed gifts match Paystack.</p>
          ) : (
            data.reconciliationIssues.map((issue) => (
              <div
                key={issue.id}
                className="flex flex-wrap items-center justify-between rounded-[12px] bg-[#FF6B35]/15 px-3 py-2 text-xs font-bold"
              >
                <span>
                  {issue.payment_ref} · {issue.issue_type}
                </span>
                <span className="tabular-nums">
                  Expected {formatNaira(issue.expected_kobo)} / Actual{" "}
                  {formatNaira(issue.actual_kobo)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Security Events & Webhook Logs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <h2 className="font-display text-xl text-[#12372A]">Security Events</h2>
          <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
            {data.securityEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-[12px] border border-[#111]/15 px-3 py-2 text-xs"
              >
                <div className="flex justify-between font-bold">
                  <span>{ev.event_type}</span>
                  <span className="uppercase text-[#FF6B35]">{ev.severity}</span>
                </div>
                <div className="mt-0.5 text-[#111]/70">
                  {ev.path} · {ev.detail}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <h2 className="font-display text-xl text-[#12372A]">Webhook Delivery Log</h2>
          <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
            {data.webhookLogs.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-[12px] border border-[#111]/15 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-bold">{w.event_type}</span>{" "}
                  <span className="opacity-65">{w.payment_ref ?? ""}</span>
                </div>
                <span className="rounded-full border border-[#111] bg-[#FFF6E5] px-2 py-0.5 font-bold">
                  {w.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
