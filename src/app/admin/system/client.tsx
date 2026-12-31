"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { AdminPageHeader, useAdminData } from "@/components/admin/AdminShell";
import {
  AdminCard,
  AdminCardContent,
  AdminCardDescription,
  AdminCardHeader,
  AdminCardTitle,
  AdminEmptyState,
  AdminSkeleton,
  StatusChip,
} from "@/components/admin/ui";

interface HealthResponse {
  status: string;
  timestamp: string;
  durationMs: number;
  checks: Record<string, { ok: boolean; latencyMs?: number }>;
}

export default function AdminSystemPage() {
  const { data } = useAdminData();
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  if (!data) return null;

  const lastWebhook = data.webhookLogs[0];
  const lastReconcile = data.auditLogs.find(
    (l) => l.action.includes("cron") || l.action.includes("reconcil")
  );
  const envChecklist = data.envChecklist ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="System & Health"
        description="Infrastructure status, environment checklist (boolean only), and audit log."
        actions={<StatusChip variant="neutral">v{data.appVersion ?? "0.1.0"}</StatusChip>}
      />

      {/* Health Checks */}
      <AdminCard>
        <AdminCardHeader>
          <AdminCardTitle>Service Health</AdminCardTitle>
          <AdminCardDescription>
            Database, payment webhooks, reconciliation cron, and email delivery
          </AdminCardDescription>
        </AdminCardHeader>
        <AdminCardContent>
          {!health ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <AdminSkeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-center justify-between rounded-[12px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5 text-xs">
                <span className="font-semibold text-[#111]">Database</span>
                <StatusChip variant={health.checks.database?.ok ? "success" : "danger"}>
                  {health.checks.database?.ok
                    ? `OK (${health.checks.database.latencyMs ?? 0}ms)`
                    : "DOWN"}
                </StatusChip>
              </div>
              <div className="flex items-center justify-between rounded-[12px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5 text-xs">
                <span className="font-semibold text-[#111]">Last Webhook</span>
                <StatusChip variant={lastWebhook ? "success" : "warning"}>
                  {lastWebhook
                    ? new Date(lastWebhook.created_at).toLocaleDateString()
                    : "None yet"}
                </StatusChip>
              </div>
              <div className="flex items-center justify-between rounded-[12px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5 text-xs">
                <span className="font-semibold text-[#111]">Last Reconcile</span>
                <StatusChip variant={lastReconcile ? "success" : "info"}>
                  {lastReconcile
                    ? new Date(lastReconcile.created_at).toLocaleDateString()
                    : "No log yet"}
                </StatusChip>
              </div>
              <div className="flex items-center justify-between rounded-[12px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5 text-xs">
                <span className="font-semibold text-[#111]">Email (Resend)</span>
                <StatusChip
                  variant={
                    envChecklist.find((e) => e.key === "RESEND_API_KEY")?.set
                      ? "success"
                      : "warning"
                  }
                >
                  {envChecklist.find((e) => e.key === "RESEND_API_KEY")?.set
                    ? "Configured"
                    : "Fallback"}
                </StatusChip>
              </div>
            </div>
          )}
        </AdminCardContent>
      </AdminCard>

      {/* Environment Checklist (Never exposes values) */}
      <AdminCard>
        <AdminCardHeader>
          <AdminCardTitle>Environment Checklist</AdminCardTitle>
          <AdminCardDescription>
            Presence check only — secret values are never sent to the client.
          </AdminCardDescription>
        </AdminCardHeader>
        <AdminCardContent>
          {envChecklist.length === 0 ? (
            <AdminEmptyState title="No checklist available" />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {envChecklist.map((item) => (
                <div
                  key={item.key}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/50 px-3.5 py-2.5 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium text-[#111]">
                    {item.set ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#125B33]" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" />
                    )}
                    <span className="truncate">{item.key}</span>
                  </span>
                  <StatusChip variant={item.set ? "success" : "danger"}>
                    {item.set ? "Set" : "Missing"}
                  </StatusChip>
                </div>
              ))}
            </div>
          )}
        </AdminCardContent>
      </AdminCard>

      {/* Audit Log */}
      <AdminCard>
        <AdminCardHeader>
          <AdminCardTitle>Audit Log</AdminCardTitle>
          <AdminCardDescription>Latest admin actions</AdminCardDescription>
        </AdminCardHeader>
        <AdminCardContent className="max-h-80 space-y-2 overflow-y-auto">
          {data.auditLogs.length === 0 ? (
            <AdminEmptyState title="No audit log entries yet" />
          ) : (
            data.auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E5DDD0] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#111]">{log.action}</span>
                  <span className="text-[#111]/60">
                    {" "}
                    · {log.actor_email ?? "system"} ({log.actor_role})
                  </span>
                </div>
                <span className="text-[#111]/55 tabular-nums">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </AdminCardContent>
      </AdminCard>
    </div>
  );
}
