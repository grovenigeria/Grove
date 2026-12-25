"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity } from "lucide-react";
import { AdminPageHeader, useAdminData } from "@/components/admin/AdminShell";
import {
  AdminCard,
  AdminCardContent,
  AdminCardDescription,
  AdminCardHeader,
  AdminCardTitle,
  AdminEmptyState,
  StatusChip,
} from "@/components/admin/ui";
import {
  AdminScrollReveal,
  AdminStaggerGrid,
  AdminStaggerItem,
  CountUpNumber,
} from "@/components/admin/motion";
import { LiveSessionsChart } from "@/components/admin/charts";

export default function AdminLivePage() {
  const { data, refresh } = useAdminData();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
      void refresh();
    }, 15_000);
    return () => clearInterval(id);
  }, [refresh]);

  const liveStats = useMemo(() => {
    if (!data) return null;
    const onlineSessions = new Set(data.presenceActive.map((p) => p.session_id)).size;
    const giftLinkSessions = new Set(
      data.presenceActive.filter((p) => p.surface === "gift_link").map((p) => p.session_id)
    ).size;
    const marketingSessions = new Set(
      data.presenceActive.filter((p) => p.surface === "marketing").map((p) => p.session_id)
    ).size;

    const pageCounts = new Map<string, number>();
    for (const row of data.presenceActive) {
      pageCounts.set(row.path, (pageCounts.get(row.path) ?? 0) + 1);
    }
    const topPages = Array.from(pageCounts.entries())
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const deviceCounts = new Map<string, number>();
    const thirtyMinsAgo = nowMs - 30 * 60 * 1000;
    for (const ev of data.events) {
      if (new Date(ev.created_at).getTime() >= thirtyMinsAgo) {
        const d = ev.device_type || "unknown";
        deviceCounts.set(d, (deviceCounts.get(d) ?? 0) + 1);
      }
    }
    const devices = Array.from(deviceCounts.entries()).map(([device, count]) => ({
      device,
      count,
    }));

    const series = data.presenceBuckets.map((b) => ({
      time: b.bucket_minute.slice(11, 16),
      concurrent: b.concurrent_sessions,
      giftLinks: b.gift_link_sessions,
    }));

    return {
      onlineSessions,
      giftLinkSessions,
      marketingSessions,
      topPages,
      devices,
      series,
    };
  }, [data, nowMs]);

  if (!data || !liveStats) return null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Live Now"
        description="Active sessions in the last 2 minutes · auto-refreshes every 15s"
        actions={<StatusChip variant="success">Live · 15s poll</StatusChip>}
      />

      <AdminStaggerGrid className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdminStaggerItem>
          <AdminCard>
            <AdminCardContent className="p-4">
              <div className="text-xs font-medium text-[#111]/60">People Online Now</div>
              <div className="mt-1 font-display text-3xl text-[#12372A]">
                <CountUpNumber value={liveStats.onlineSessions} />
              </div>
            </AdminCardContent>
          </AdminCard>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <AdminCard>
            <AdminCardContent className="p-4">
              <div className="text-xs font-medium text-[#111]/60">On Gift Tree Links</div>
              <div className="mt-1 font-display text-3xl text-[#B83B12]">
                <CountUpNumber value={liveStats.giftLinkSessions} />
              </div>
            </AdminCardContent>
          </AdminCard>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <AdminCard>
            <AdminCardContent className="p-4">
              <div className="text-xs font-medium text-[#111]/60">On Marketing Pages</div>
              <div className="mt-1 font-display text-3xl text-[#12372A]">
                <CountUpNumber value={liveStats.marketingSessions} />
              </div>
            </AdminCardContent>
          </AdminCard>
        </AdminStaggerItem>
      </AdminStaggerGrid>

      <AdminScrollReveal>
        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Concurrent Sessions (Last 60 Minutes)</AdminCardTitle>
            <AdminCardDescription>Minute-level active sessions across the platform</AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent>
            {liveStats.series.length === 0 ? (
              <AdminEmptyState
                icon={Activity}
                title="No presence buckets recorded yet"
                description="Active sessions will chart here as visitors browse."
              />
            ) : (
              <LiveSessionsChart data={liveStats.series} />
            )}
          </AdminCardContent>
        </AdminCard>
      </AdminScrollReveal>

      <AdminScrollReveal className="grid gap-6 lg:grid-cols-2">
        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Active Pages</AdminCardTitle>
            <AdminCardDescription>Pages currently open by visitors</AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent className="space-y-2">
            {liveStats.topPages.length === 0 ? (
              <AdminEmptyState title="No active pages right now" />
            ) : (
              liveStats.topPages.map((p) => (
                <div
                  key={p.path}
                  className="flex items-center justify-between rounded-[10px] border border-[#EFE8DC] bg-[#FAF6EE]/50 px-3 py-2 text-xs font-medium"
                >
                  <span className="truncate">{p.path}</span>
                  <StatusChip variant="success">{p.count}</StatusChip>
                </div>
              ))
            )}
          </AdminCardContent>
        </AdminCard>

        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Device Breakdown (30m)</AdminCardTitle>
            <AdminCardDescription>Events by device type</AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent className="space-y-2">
            {liveStats.devices.length === 0 ? (
              <AdminEmptyState title="No device telemetry in the last 30 minutes" />
            ) : (
              liveStats.devices.map((d) => (
                <div
                  key={d.device}
                  className="flex items-center justify-between rounded-[10px] border border-[#EFE8DC] bg-[#FAF6EE]/50 px-3 py-2 text-xs font-medium"
                >
                  <span className="capitalize">{d.device}</span>
                  <StatusChip variant="info">{d.count}</StatusChip>
                </div>
              ))
            )}
          </AdminCardContent>
        </AdminCard>
      </AdminScrollReveal>
    </div>
  );
}
