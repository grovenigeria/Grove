"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Download } from "lucide-react";
import { useAdminData, exportCsv } from "@/components/admin/AdminShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNaira } from "@/lib/security";

function computeDelta(curr: number, prev: number): { label: string; positive: boolean } {
  if (prev <= 0 && curr <= 0) return { label: "0% vs prev", positive: true };
  if (prev <= 0) return { label: "+100% vs prev", positive: true };
  const pct = Math.round(((curr - prev) / prev) * 100);
  return {
    label: `${pct >= 0 ? "+" : ""}${pct}% vs prev`,
    positive: pct >= 0,
  };
}

export default function AdminOverviewPage() {
  const { data, days } = useAdminData();
  const [nowMs] = useState(() => Date.now());

  const stats = useMemo(() => {
    if (!data) return null;
    const confirmed = data.gifts.filter((g) => g.status === "confirmed");
    const prevConfirmed = (data.previousGifts ?? []).filter(
      (g) => g.status === "confirmed"
    );

    const grossKobo = confirmed.reduce((s, g) => s + Number(g.amount_kobo || 0), 0);
    const prevGrossKobo = prevConfirmed.reduce((s, g) => s + Number(g.amount_kobo || 0), 0);

    const feeKobo = confirmed.reduce((s, g) => s + Number(g.fee_kobo || 0), 0);
    const prevFeeKobo = prevConfirmed.reduce((s, g) => s + Number(g.fee_kobo || 0), 0);

    const boxes = confirmed.reduce((s, g) => s + Number(g.quantity || 1), 0);
    const prevBoxes = prevConfirmed.reduce((s, g) => s + Number(g.quantity || 1), 0);

    const sinceMs = nowMs - days * 24 * 3600 * 1000;
    const prevSinceMs = sinceMs - days * 24 * 3600 * 1000;

    const newUsers = data.users.filter(
      (u) => new Date(u.created_at).getTime() >= sinceMs
    ).length;
    const prevNewUsers = data.users.filter((u) => {
      const t = new Date(u.created_at).getTime();
      return t >= prevSinceMs && t < sinceMs;
    }).length;

    const activeTrees = data.trees.filter((t) => t.is_active && !t.is_frozen).length;
    const giftStarts = data.events.filter((e) => e.event_name === "gift_start").length;
    const conversionPct =
      giftStarts > 0 ? Math.round((confirmed.length / giftStarts) * 100) : 0;

    const byDay = new Map<string, { date: string; volumeNaira: number; gifts: number; boxes: number }>();
    for (const g of confirmed) {
      const day = g.created_at.slice(0, 10);
      const curr = byDay.get(day) ?? { date: day, volumeNaira: 0, gifts: 0, boxes: 0 };
      curr.volumeNaira += Math.round(Number(g.amount_kobo || 0) / 100);
      curr.gifts += 1;
      curr.boxes += Number(g.quantity || 1);
      byDay.set(day, curr);
    }

    const series = Array.from(byDay.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const sparkSeries = series.length > 1 ? series : [{ date: "0", volumeNaira: 0, gifts: 0, boxes: 0 }, ...series];

    const pendingPayouts = data.payouts.filter((p) => p.status === "pending");
    const openReports = data.reports.filter((r) => r.status === "open");
    const openReconcile = data.reconciliationIssues.filter((r) => !r.resolved);

    return {
      grossKobo,
      prevGrossKobo,
      feeKobo,
      prevFeeKobo,
      giftsConfirmed: confirmed.length,
      prevGiftsConfirmed: prevConfirmed.length,
      boxes,
      prevBoxes,
      newUsers,
      prevNewUsers,
      activeTrees,
      conversionPct,
      series,
      sparkSeries,
      pendingPayouts,
      openReports,
      openReconcile,
      recentGifts: confirmed.slice(0, 6),
    };
  }, [data, days, nowMs]);

  if (!data || !stats) return null;

  const kpis = [
    {
      label: "Gross volume",
      value: formatNaira(stats.grossKobo),
      delta: computeDelta(stats.grossKobo, stats.prevGrossKobo),
      sparkKey: "volumeNaira",
      color: "#12372A",
    },
    {
      label: "Platform fees",
      value: formatNaira(stats.feeKobo),
      delta: computeDelta(stats.feeKobo, stats.prevFeeKobo),
      sparkKey: "volumeNaira",
      color: "#FF6B35",
    },
    {
      label: "Confirmed gifts",
      value: stats.giftsConfirmed.toLocaleString(),
      delta: computeDelta(stats.giftsConfirmed, stats.prevGiftsConfirmed),
      sparkKey: "gifts",
      color: "#12372A",
    },
    {
      label: "Boxes gifted",
      value: stats.boxes.toLocaleString(),
      delta: computeDelta(stats.boxes, stats.prevBoxes),
      sparkKey: "boxes",
      color: "#FF6B35",
    },
    {
      label: "New users",
      value: stats.newUsers.toLocaleString(),
      delta: computeDelta(stats.newUsers, stats.prevNewUsers),
      sparkKey: "gifts",
      color: "#12372A",
    },
    {
      label: "Active trees",
      value: stats.activeTrees.toLocaleString(),
      delta: { label: `${data.trees.length} total`, positive: true },
      sparkKey: "boxes",
      color: "#12372A",
    },
    {
      label: "Gift conversion",
      value: `${stats.conversionPct}%`,
      delta: { label: "gift_start → paid", positive: true },
      sparkKey: "gifts",
      color: "#FF6B35",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#12372A]">Overview</h1>
          <p className="text-xs font-medium text-[#111]/65">
            Last {days} {days === 1 ? "day" : "days"} vs previous {days}-day window
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => exportCsv("grove-overview-series.csv", stats.series)}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </Button>
      </div>

      {/* 7 KPI Cards with Deltas + Sparklines */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-[#111]/60">
                    {k.label}
                  </div>
                  <div className="mt-1 font-display text-2xl text-[#12372A] tabular-nums">
                    {k.value}
                  </div>
                </div>
                <div className="h-10 w-16 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.sparkSeries}>
                      <Line
                        type="monotone"
                        dataKey={k.sparkKey}
                        stroke={k.color}
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="mt-2">
                <Badge variant={k.delta.positive ? "success" : "danger"}>
                  {k.delta.label}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Gift Volume (₦)</CardTitle>
          <CardDescription>Confirmed gift volume and count across the selected window.</CardDescription>
        </CardHeader>
        <CardContent>
          {stats.series.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-[12px] border-[1.5px] border-dashed border-[#111]/25 bg-[#FFF6E5] text-sm font-medium text-[#111]/60">
              No confirmed gifts in this period yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="volumeNaira"
                    stroke="#12372A"
                    strokeWidth={2.5}
                    fill="#7BD389"
                    fillOpacity={0.65}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Split: Recent Gifts + Alerts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Gifts</CardTitle>
              <CardDescription>Latest confirmed ornaments</CardDescription>
            </div>
            <Link href="/admin/revenue" className="text-xs font-bold underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {stats.recentGifts.length === 0 ? (
              <p className="py-6 text-center text-xs font-medium text-[#111]/60">
                No recent confirmed gifts.
              </p>
            ) : (
              stats.recentGifts.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111]/20 bg-[#FFF6E5] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold">
                      {g.is_anonymous ? "Anonymous" : g.giver_name}
                    </span>{" "}
                    <span className="text-[#111]/65">
                      → {g.trees?.title ?? "Tree"} ({g.quantity} boxes)
                    </span>
                  </div>
                  <span className="font-bold tabular-nums">{formatNaira(g.amount_kobo)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alerts & Action Queue</CardTitle>
            <CardDescription>Items needing admin attention</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111] bg-[#FFE27A] px-3.5 py-2.5 text-xs font-bold">
              <span>Pending payout requests</span>
              <Link href="/admin/payouts" className="underline">
                {stats.pendingPayouts.length} pending →
              </Link>
            </div>
            <div className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111] bg-[#A8D8EA] px-3.5 py-2.5 text-xs font-bold">
              <span>Open tree reports</span>
              <Link href="/admin/risk" className="underline">
                {stats.openReports.length} open →
              </Link>
            </div>
            <div className="flex items-center justify-between rounded-[12px] border-[1.5px] border-[#111] bg-[#FFF6E5] px-3.5 py-2.5 text-xs font-bold">
              <span>Reconciliation mismatches</span>
              <Link href="/admin/risk" className="underline">
                {stats.openReconcile.length} unresolved →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
