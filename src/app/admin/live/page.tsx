"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useAdminData } from "@/components/admin/AdminShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
      .slice(0, 8);

    // Device breakdown from recent telemetry events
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

    const chartData = data.presenceBuckets.slice(-30).map((b) => ({
      time: b.bucket_minute.slice(11, 16),
      total: b.concurrent_sessions,
      giftLinks: b.gift_link_sessions,
      marketing: b.marketing_sessions,
    }));

    return {
      onlineSessions,
      giftLinkSessions,
      marketingSessions,
      topPages,
      devices,
      chartData,
    };
  }, [data, nowMs]);

  if (!data || !liveStats) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#12372A]">Live Now</h1>
          <p className="text-xs font-medium text-[#111]/65">
            Active sessions in the last 2 minutes · auto-refreshes every 15s
          </p>
        </div>
        <Badge variant="success">Live · 15s poll</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-[#12372A] text-[#FFF6E5]">
          <CardContent className="p-5">
            <div className="text-xs font-bold uppercase text-[#7BD389]">Online right now</div>
            <div className="mt-1 font-display text-5xl tabular-nums">
              {liveStats.onlineSessions}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-bold uppercase text-[#111]/60">On gift links</div>
            <div className="mt-1 font-display text-4xl text-[#FF6B35] tabular-nums">
              {liveStats.giftLinkSessions}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-bold uppercase text-[#111]/60">On marketing pages</div>
            <div className="mt-1 font-display text-4xl text-[#12372A] tabular-nums">
              {liveStats.marketingSessions}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Last 30 Minutes</CardTitle>
          <CardDescription>Concurrent active sessions per minute</CardDescription>
        </CardHeader>
        <CardContent>
          {liveStats.chartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-[12px] border-[1.5px] border-dashed border-[#111]/25 bg-[#FFF6E5] text-sm font-medium text-[#111]/60">
              No presence buckets recorded in the last 30 minutes.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={liveStats.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="total" stroke="#12372A" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="giftLinks" stroke="#FF6B35" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Active Pages</CardTitle>
            <CardDescription>Top routes with active visitors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {liveStats.topPages.length === 0 ? (
              <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                No active visitors right now.
              </p>
            ) : (
              liveStats.topPages.map((p) => (
                <div
                  key={p.path}
                  className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111]/15 bg-[#FFF6E5] px-3 py-2 text-xs font-bold"
                >
                  <span className="truncate">{p.path}</span>
                  <Badge variant="info">{p.count}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Devices (Last 30m)</CardTitle>
            <CardDescription>Breakdown from telemetry events</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {liveStats.devices.length === 0 ? (
              <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                No device telemetry in the last 30 minutes.
              </p>
            ) : (
              liveStats.devices.map((d) => (
                <div
                  key={d.device}
                  className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111]/15 bg-[#FFF6E5] px-3 py-2 text-xs font-bold capitalize"
                >
                  <span>{d.device}</span>
                  <Badge variant="default">{d.count} events</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
