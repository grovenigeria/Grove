"use client";

import { useEffect, useState } from "react";
import { useAdminData } from "@/components/admin/AdminShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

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
  const lastCron = data.auditLogs.find((l) => l.action.includes("cron") || l.action.includes("reconcil"));
  const envChecklist = data.envChecklist ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#12372A]">System & Health</h1>
          <p className="text-xs font-medium text-[#111]/65">
            Infrastructure status, environment checklist (boolean only), and audit log.
          </p>
        </div>
        <Badge variant="dark">Version: {data.appVersion ?? "0.1.0"}</Badge>
      </div>

      {/* Health Checks */}
      <Card>
        <CardHeader>
          <CardTitle>Service Health Checks</CardTitle>
          <CardDescription>Database, payment webhooks, cron, and email delivery</CardDescription>
        </CardHeader>
        <CardContent>
          {!health ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3 text-xs font-bold">
                <span>Database</span>
                <Badge variant={health.checks.database?.ok ? "success" : "danger"}>
                  {health.checks.database?.ok
                    ? `OK (${health.checks.database.latencyMs ?? 0}ms)`
                    : "DOWN"}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3 text-xs font-bold">
                <span>Payment Webhook</span>
                <Badge variant={lastWebhook ? "success" : "warning"}>
                  {lastWebhook
                    ? new Date(lastWebhook.created_at).toLocaleDateString()
                    : "None yet"}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3 text-xs font-bold">
                <span>Cron Last Run</span>
                <Badge variant={lastCron ? "success" : "info"}>
                  {lastCron
                    ? new Date(lastCron.created_at).toLocaleDateString()
                    : "No log yet"}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3 text-xs font-bold">
                <span>Email (Resend)</span>
                <Badge
                  variant={
                    envChecklist.find((e) => e.key === "RESEND_API_KEY")?.set
                      ? "success"
                      : "warning"
                  }
                >
                  {envChecklist.find((e) => e.key === "RESEND_API_KEY")?.set
                    ? "Configured"
                    : "Console fallback"}
                </Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Environment Checklist (Never exposes values) */}
      <Card>
        <CardHeader>
          <CardTitle>Environment Checklist</CardTitle>
          <CardDescription>Presence check only — secret values are never sent to the client.</CardDescription>
        </CardHeader>
        <CardContent>
          {envChecklist.length === 0 ? (
            <p className="text-xs text-[#111]/60">No checklist available.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {envChecklist.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111]/25 bg-[#FFF6E5] px-3 py-2 text-xs font-bold"
                >
                  <span className="truncate pr-2">{item.key}</span>
                  <Badge variant={item.set ? "success" : "warning"}>
                    {item.set ? "Set" : "Missing"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit Log */}
      <Card>
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
          <CardDescription>Latest admin actions</CardDescription>
        </CardHeader>
        <CardContent className="max-h-80 space-y-2 overflow-y-auto">
          {data.auditLogs.length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-[#111]/60">
              No audit log entries yet.
            </p>
          ) : (
            data.auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#111]/15 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-bold">{log.action}</span> ·{" "}
                  <span>{log.actor_email ?? "system"}</span> ({log.actor_role})
                </div>
                <span className="opacity-65 tabular-nums">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
