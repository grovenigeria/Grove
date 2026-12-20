"use client";

import { useEffect, useMemo } from "react";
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
import { formatNaira } from "@/lib/security";

export default function AdminLivePage() {
  const { data, refresh } = useAdminData();

  // Auto-refresh every 15s
  useEffect(() => {
    const id = setInterval(() => {
      refresh();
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

    const chartData = data.presenceBuckets.map((b) => ({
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
      chartData,
    };
  }, [data]);

  if (!data || !liveStats) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl text-[#12372A]">Live Now</h1>
        <span className="rounded-full border-[2px] border-[#111] bg-[#7BD389] px-3 py-1 text-xs font-bold">
          Auto-refreshing 15s
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-[#12372A] p-5 text-white shadow-[4px_4px_0_#111]">
          <div className="text-xs font-bold uppercase text-[#7BD389]">Online right now</div>
          <div className="mt-1 font-display text-5xl tabular-nums">
            {liveStats.onlineSessions}
          </div>
        </div>
        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <div className="text-xs font-bold uppercase text-[#111]/60">On gift links</div>
          <div className="mt-1 font-display text-4xl text-[#FF6B35] tabular-nums">
            {liveStats.giftLinkSessions}
          </div>
        </div>
        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <div className="text-xs font-bold uppercase text-[#111]/60">On marketing pages</div>
          <div className="mt-1 font-display text-4xl text-[#12372A] tabular-nums">
            {liveStats.marketingSessions}
          </div>
        </div>
      </div>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Last 60 minutes concurrent visitors</h2>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={liveStats.chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="total" stroke="#12372A" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="giftLinks" stroke="#FF6B35" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <h2 className="font-display text-xl text-[#12372A]">Top pages right now</h2>
          <div className="mt-3 space-y-2">
            {liveStats.topPages.length === 0 ? (
              <p className="text-sm text-[#111]/60">No active sessions in the last 2 minutes.</p>
            ) : (
              liveStats.topPages.map((p) => (
                <div
                  key={p.path}
                  className="flex items-center justify-between rounded-[12px] bg-[#FFF6E5] px-3 py-2 text-sm font-semibold"
                >
                  <span className="truncate">{p.path}</span>
                  <span className="tabular-nums">{p.count}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <h2 className="font-display text-xl text-[#12372A]">Latest gifts feed</h2>
          <div className="mt-3 space-y-2">
            {data.gifts.slice(0, 8).map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between rounded-[12px] border border-[#111]/15 px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-bold">{g.is_anonymous ? "Anonymous" : g.giver_name}</span>
                  <span className="text-[#111]/65">
                    {" "}
                    · {g.quantity} box{g.quantity > 1 ? "es" : ""} on {g.trees?.title ?? "Tree"}
                  </span>
                </div>
                <span className="font-bold text-[#12372A] tabular-nums">
                  {formatNaira(g.amount_kobo)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
