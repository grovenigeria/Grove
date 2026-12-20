"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useAdminData, exportCsv } from "@/components/admin/AdminShell";
import { formatNaira } from "@/lib/security";

export default function AdminOverviewPage() {
  const { data } = useAdminData();

  const stats = useMemo(() => {
    if (!data) return null;
    const confirmed = data.gifts.filter((g) => g.status === "confirmed");
    const attempted = data.gifts.length;
    const grossKobo = confirmed.reduce((s, g) => s + Number(g.amount_kobo || 0), 0);
    const feeKobo = confirmed.reduce((s, g) => s + Number(g.fee_kobo || 0), 0);
    const boxes = confirmed.reduce((s, g) => s + Number(g.quantity || 1), 0);
    const pendingPayoutKobo = data.payouts
      .filter((p) => p.status === "pending")
      .reduce((s, p) => s + Number(p.amount_kobo || 0), 0);
    const visitors = data.events.filter((e) => e.event_name === "page_view").length;
    const giftStarts = data.events.filter((e) => e.event_name === "gift_start").length;

    const byDay = new Map<string, { date: string; volumeNaira: number; gifts: number }>();
    for (const g of confirmed) {
      const day = g.created_at.slice(0, 10);
      const curr = byDay.get(day) ?? { date: day, volumeNaira: 0, gifts: 0 };
      curr.volumeNaira += Math.round(Number(g.amount_kobo || 0) / 100);
      curr.gifts += 1;
      byDay.set(day, curr);
    }

    return {
      visitors,
      signups: data.users.length,
      treesCreated: data.trees.length,
      giftsConfirmed: confirmed.length,
      boxes,
      grossKobo,
      feeKobo,
      pendingPayoutKobo,
      conversionPct: giftStarts > 0 ? Math.round((confirmed.length / giftStarts) * 100) : 0,
      paySuccessPct: attempted > 0 ? Math.round((confirmed.length / attempted) * 100) : 100,
      series: Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date)),
    };
  }, [data]);

  if (!data || !stats) return null;

  const kpis = [
    { label: "Page views", value: stats.visitors.toLocaleString() },
    { label: "Signups", value: stats.signups.toLocaleString() },
    { label: "Trees active", value: stats.treesCreated.toLocaleString() },
    { label: "Gifts confirmed", value: stats.giftsConfirmed.toLocaleString() },
    { label: "Boxes gifted", value: stats.boxes.toLocaleString() },
    { label: "Gross volume", value: formatNaira(stats.grossKobo) },
    { label: "Platform fees", value: formatNaira(stats.feeKobo) },
    { label: "Pending payouts", value: formatNaira(stats.pendingPayoutKobo) },
    { label: "Gift conversion", value: `${stats.conversionPct}%` },
    { label: "Pay success rate", value: `${stats.paySuccessPct}%` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-[#12372A]">Overview</h1>
        <button
          type="button"
          onClick={() => exportCsv("grove-overview-series.csv", stats.series)}
          className="rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-xs font-bold shadow-[3px_3px_0_#111]"
        >
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-[16px] border-[2px] border-[#111] bg-white p-4 shadow-[3px_3px_0_#111]"
          >
            <div className="text-xs font-semibold text-[#111]/65">{k.label}</div>
            <div className="mt-1 font-display text-2xl text-[#12372A] tabular-nums">
              {k.value}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Daily Gift Volume (₦)</h2>
        <div className="mt-4 h-72 w-full">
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
                fillOpacity={0.6}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
