"use client";

import { useEffect, useState } from "react";
import { useAdminData } from "@/components/admin/AdminShell";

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

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-[#12372A]">System & Audit Log</h1>

      <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Service Health Checks</h2>
        {!health ? (
          <p className="mt-2 text-sm text-[#111]/60">Checking services...</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {Object.entries(health.checks).map(([name, info]) => (
              <div
                key={name}
                className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3 text-sm font-bold"
              >
                <span className="capitalize">{name}</span>
                <span
                  className={`rounded-full border border-[#111] px-2.5 py-0.5 text-xs ${
                    info.ok ? "bg-[#7BD389]" : "bg-[#FF6B35]"
                  }`}
                >
                  {info.ok ? `OK (${info.latencyMs ?? 0}ms)` : "DOWN"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Audit Log</h2>
        <div className="mt-3 space-y-2 max-h-96 overflow-y-auto">
          {data.auditLogs.map((log) => (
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
          ))}
        </div>
      </section>
    </div>
  );
}
