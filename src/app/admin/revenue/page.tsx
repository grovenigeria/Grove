"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useAdminData, exportCsv } from "@/components/admin/AdminShell";
import { formatNaira } from "@/lib/security";

export default function AdminRevenuePage() {
  const { data } = useAdminData();

  const analytics = useMemo(() => {
    if (!data) return null;
    const confirmed = data.gifts.filter((g) => g.status === "confirmed");

    const boxBuckets = [
      { bucket: "1 box", count: 0 },
      { bucket: "2–9", count: 0 },
      { bucket: "10–24", count: 0 },
      { bucket: "25–50", count: 0 },
    ];
    const byPurpose = new Map<string, number>();
    const byTree = new Map<string, { title: string; slug: string; totalKobo: number; gifts: number }>();

    for (const g of confirmed) {
      const q = Number(g.quantity || 1);
      if (q === 1) boxBuckets[0].count += 1;
      else if (q <= 9) boxBuckets[1].count += 1;
      else if (q <= 24) boxBuckets[2].count += 1;
      else boxBuckets[3].count += 1;

      const purpose = g.trees?.purpose ?? "other";
      byPurpose.set(purpose, (byPurpose.get(purpose) ?? 0) + Number(g.amount_kobo || 0));

      const treeCurr = byTree.get(g.tree_id) ?? {
        title: g.trees?.title ?? "Tree",
        slug: g.trees?.slug ?? "",
        totalKobo: 0,
        gifts: 0,
      };
      treeCurr.totalKobo += Number(g.amount_kobo || 0);
      treeCurr.gifts += 1;
      byTree.set(g.tree_id, treeCurr);
    }

    const avgGiftKobo =
      confirmed.length > 0
        ? Math.round(confirmed.reduce((s, g) => s + Number(g.amount_kobo || 0), 0) / confirmed.length)
        : 0;

    return {
      avgGiftKobo,
      boxBuckets,
      purposeSeries: Array.from(byPurpose.entries()).map(([purpose, kobo]) => ({
        purpose,
        naira: Math.round(kobo / 100),
      })),
      topTrees: Array.from(byTree.values())
        .sort((a, b) => b.totalKobo - a.totalKobo)
        .slice(0, 10),
    };
  }, [data]);

  if (!data || !analytics) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-[#12372A]">Revenue & Gifts</h1>
        <button
          type="button"
          onClick={() => exportCsv("grove-top-trees.csv", analytics.topTrees)}
          className="rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-xs font-bold shadow-[3px_3px_0_#111]"
        >
          Export Top Trees CSV
        </button>
      </div>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <div className="text-xs font-bold uppercase text-[#111]/60">Average gift size</div>
        <div className="mt-1 font-display text-4xl text-[#12372A] tabular-nums">
          {formatNaira(analytics.avgGiftKobo)}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <h2 className="font-display text-xl text-[#12372A]">Boxes per Gift Distribution</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.boxBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#FF6B35" stroke="#111" strokeWidth={2} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
          <h2 className="font-display text-xl text-[#12372A]">Volume by Purpose (₦)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.purposeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis dataKey="purpose" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="naira" fill="#7BD389" stroke="#111" strokeWidth={2} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Top 10 Trees</h2>
        <div className="mt-3 space-y-2">
          {analytics.topTrees.map((t, idx) => (
            <div
              key={`${t.slug}-${idx}`}
              className="flex items-center justify-between rounded-[12px] bg-[#FFF6E5] px-4 py-2.5 text-sm font-semibold"
            >
              <span>
                {idx + 1}. {t.title} <span className="text-xs opacity-60">/{t.slug}</span>
              </span>
              <span className="tabular-nums">
                {t.gifts} gifts · {formatNaira(t.totalKobo)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
