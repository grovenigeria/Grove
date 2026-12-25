"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CreditCard, Download, Gift, Trees } from "lucide-react";
import { AdminPageHeader, useAdminData, exportCsv } from "@/components/admin/AdminShell";
import {
  AdminButton,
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
import {
  GiftsBarChart,
  PayoutStatusDonut,
  RevenueAreaChart,
  SparklineChart,
} from "@/components/admin/charts";
import { formatNaira } from "@/lib/security";
import { shouldCountReconciliationIssueAsSuspicious } from "@/lib/reconciliation";

function computeDelta(
  curr: number,
  prev: number
): { label: string; variant: "success" | "danger" | "neutral" } {
  if (prev <= 0) return { label: "New", variant: "neutral" };
  const pct = Math.round(((curr - prev) / prev) * 100);
  return {
    label: `${pct >= 0 ? "+" : ""}${pct}% vs prev`,
    variant: pct >= 0 ? "success" : "danger",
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
    const sparkSeries =
      series.length > 1
        ? series
        : [{ date: "0", volumeNaira: 0, gifts: 0, boxes: 0 }, ...series];

    // Top trees by confirmed boxes in window
    const treeAgg = new Map<
      string,
      { id: string; title: string; slug: string; boxes: number; volumeKobo: number }
    >();
    for (const g of confirmed) {
      const existing = treeAgg.get(g.tree_id) ?? {
        id: g.tree_id,
        title: g.trees?.title ?? "Tree",
        slug: g.trees?.slug ?? "",
        boxes: 0,
        volumeKobo: 0,
      };
      existing.boxes += Number(g.quantity || 1);
      existing.volumeKobo += Number(g.amount_kobo || 0);
      treeAgg.set(g.tree_id, existing);
    }
    const topTrees = Array.from(treeAgg.values())
      .sort((a, b) => b.boxes - a.boxes)
      .slice(0, 5);

    const pendingPayouts = data.payouts.filter((p) => p.status === "pending");
    const paidPayouts = data.payouts.filter((p) => p.status === "paid");
    const rejectedPayouts = data.payouts.filter((p) => p.status === "rejected");
    const payoutDonut = [
      { name: "Pending", value: pendingPayouts.length, color: "#FF6B35" },
      { name: "Paid", value: paidPayouts.length, color: "#12372A" },
      { name: "Rejected", value: rejectedPayouts.length, color: "#DC2626" },
    ].filter((d) => d.value > 0);

    const pendingTotalKobo = pendingPayouts.reduce(
      (s, p) => s + Number(p.amount_kobo || 0),
      0
    );

    const openReports = data.reports.filter((r) => r.status === "open");
    const openReconcile = data.reconciliationIssues.filter((i) =>
      shouldCountReconciliationIssueAsSuspicious(i)
    );

    const recentActivity = [
      ...confirmed.slice(0, 5).map((g) => ({
        id: `gift-${g.id}`,
        kind: "gift" as const,
        title: `${g.is_anonymous ? "Anonymous" : g.giver_name} gifted ${g.quantity} ${
          g.quantity === 1 ? "box" : "boxes"
        }`,
        sub: g.trees?.title ?? "Tree",
        amountKobo: g.amount_kobo,
        createdAt: g.created_at,
      })),
      ...data.payouts.slice(0, 3).map((p) => ({
        id: `payout-${p.id}`,
        kind: "payout" as const,
        title: `Payout ${p.status} · ${p.account_name}`,
        sub: p.bank_name,
        amountKobo: p.amount_kobo,
        createdAt: p.created_at,
      })),
    ]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);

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
      topTrees,
      pendingPayouts,
      pendingTotalKobo,
      payoutDonut,
      openReports,
      openReconcile,
      recentActivity,
    };
  }, [data, days, nowMs]);

  if (!data || !stats) return null;

  const kpis = [
    {
      label: "Gross volume",
      raw: stats.grossKobo,
      format: (n: number) => formatNaira(n),
      delta: computeDelta(stats.grossKobo, stats.prevGrossKobo),
      sparkKey: "volumeNaira",
      color: "#12372A",
    },
    {
      label: "Platform fees",
      raw: stats.feeKobo,
      format: (n: number) => formatNaira(n),
      delta: computeDelta(stats.feeKobo, stats.prevFeeKobo),
      sparkKey: "volumeNaira",
      color: "#FF6B35",
    },
    {
      label: "Confirmed gifts",
      raw: stats.giftsConfirmed,
      format: (n: number) => n.toLocaleString(),
      delta: computeDelta(stats.giftsConfirmed, stats.prevGiftsConfirmed),
      sparkKey: "gifts",
      color: "#12372A",
    },
    {
      label: "Boxes gifted",
      raw: stats.boxes,
      format: (n: number) => n.toLocaleString(),
      delta: computeDelta(stats.boxes, stats.prevBoxes),
      sparkKey: "boxes",
      color: "#FF6B35",
    },
    {
      label: "New users",
      raw: stats.newUsers,
      format: (n: number) => n.toLocaleString(),
      delta: computeDelta(stats.newUsers, stats.prevNewUsers),
      sparkKey: "gifts",
      color: "#12372A",
    },
    {
      label: "Active trees",
      raw: stats.activeTrees,
      format: (n: number) => n.toLocaleString(),
      delta: { label: `${data.trees.length} total`, variant: "neutral" as const },
      sparkKey: "boxes",
      color: "#12372A",
    },
    {
      label: "Gift conversion",
      raw: stats.conversionPct,
      format: (n: number) => `${n}%`,
      delta: { label: "gift_start → paid", variant: "neutral" as const },
      sparkKey: "gifts",
      color: "#FF6B35",
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Overview"
        description={`Last ${days} ${days === 1 ? "day" : "days"} vs previous ${days}-day window`}
        actions={
          <AdminButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportCsv("grove-overview-series.csv", stats.series)}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </AdminButton>
        }
      />

      {/* KPI Cards with Count-Up + Sparklines */}
      <AdminStaggerGrid className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <AdminStaggerItem key={k.label}>
            <AdminCard>
              <AdminCardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#111]/60">{k.label}</div>
                    <div className="mt-1 font-display text-2xl text-[#12372A]">
                      <CountUpNumber value={k.raw} format={k.format} />
                    </div>
                  </div>
                  {stats.series.length >= 3 && (
                    <SparklineChart
                      data={stats.sparkSeries}
                      dataKey={k.sparkKey}
                      color={k.color}
                    />
                  )}
                </div>
                <div className="mt-2.5">
                  <StatusChip variant={k.delta.variant}>
                    {k.delta.label}
                  </StatusChip>
                </div>
              </AdminCardContent>
            </AdminCard>
          </AdminStaggerItem>
        ))}
      </AdminStaggerGrid>

      {/* Revenue Area Chart & Gifts Bar Chart */}
      <AdminScrollReveal className="grid gap-6 lg:grid-cols-2">
        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Daily Gift Volume (₦)</AdminCardTitle>
            <AdminCardDescription>
              Confirmed gift volume across the selected window
            </AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent>
            {stats.series.length === 0 ? (
              <AdminEmptyState
                title="No confirmed gifts in this period"
                description="Volume will appear here as gifts are confirmed."
              />
            ) : (
              <RevenueAreaChart data={stats.series} />
            )}
          </AdminCardContent>
        </AdminCard>

        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Daily Boxes Gifted</AdminCardTitle>
            <AdminCardDescription>
              Total boxes dropped per day
            </AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent>
            {stats.series.length === 0 ? (
              <AdminEmptyState
                title="No box drops in this period"
                description="Daily box totals will chart here."
              />
            ) : (
              <GiftsBarChart data={stats.series} />
            )}
          </AdminCardContent>
        </AdminCard>
      </AdminScrollReveal>

      {/* Payout Status Donut + Pending Payouts Quick Action + Top Trees */}
      <AdminScrollReveal className="grid gap-6 lg:grid-cols-3">
        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Payout Status</AdminCardTitle>
            <AdminCardDescription>Queue distribution</AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent>
            {stats.payoutDonut.length === 0 ? (
              <AdminEmptyState title="No payouts recorded" />
            ) : (
              <>
                <PayoutStatusDonut data={stats.payoutDonut} />
                <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
                  {stats.payoutDonut.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="font-medium text-[#111]/75">
                        {d.name}: <strong className="tabular-nums">{d.value}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </AdminCardContent>
        </AdminCard>

        <AdminCard>
          <AdminCardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <AdminCardTitle>Pending Payouts</AdminCardTitle>
              <AdminCardDescription>Waiting for transfer</AdminCardDescription>
            </div>
            <CreditCard className="h-4 w-4 text-[#FF6B35]" aria-hidden="true" />
          </AdminCardHeader>
          <AdminCardContent className="space-y-4">
            <div>
              <div className="font-display text-3xl text-[#12372A] tabular-nums">
                {formatNaira(stats.pendingTotalKobo)}
              </div>
              <p className="mt-1 text-xs text-[#111]/60">
                Across {stats.pendingPayouts.length}{" "}
                {stats.pendingPayouts.length === 1 ? "request" : "requests"}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-[10px] border border-[#EFE8DC] bg-[#FAF6EE]/60 px-3 py-2">
                <span className="text-[#111]/70">Open tree reports</span>
                <StatusChip variant={stats.openReports.length > 0 ? "warning" : "neutral"}>
                  {stats.openReports.length}
                </StatusChip>
              </div>
              <div className="flex items-center justify-between rounded-[10px] border border-[#EFE8DC] bg-[#FAF6EE]/60 px-3 py-2">
                <span className="text-[#111]/70">Needs review</span>
                <StatusChip variant={stats.openReconcile.length > 0 ? "danger" : "neutral"}>
                  {stats.openReconcile.length}
                </StatusChip>
              </div>
            </div>

            <Link
              href="/admin/payouts"
              className="inline-flex min-h-[44px] sm:min-h-[38px] w-full items-center justify-center gap-2 rounded-[10px] border border-[#12372A] bg-[#12372A] px-4 text-xs font-semibold text-[#FFF6E5] hover:bg-[#174636]"
            >
              <span>Review payouts queue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </AdminCardContent>
        </AdminCard>

        <AdminCard>
          <AdminCardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <AdminCardTitle>Top Trees</AdminCardTitle>
              <AdminCardDescription>By boxes in period</AdminCardDescription>
            </div>
            <Trees className="h-4 w-4 text-[#12372A]" aria-hidden="true" />
          </AdminCardHeader>
          <AdminCardContent className="space-y-2">
            {stats.topTrees.length === 0 ? (
              <AdminEmptyState title="No tree activity yet" />
            ) : (
              stats.topTrees.map((t, idx) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-[#EFE8DC] bg-[#FAF6EE]/50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#111]">
                      {idx + 1}. {t.title}
                    </div>
                    {t.slug && (
                      <div className="truncate text-[11px] text-[#111]/55">
                        grove.ng/{t.slug}
                      </div>
                    )}
                  </div>
                  <StatusChip variant="success">{t.boxes} boxes</StatusChip>
                </div>
              ))
            )}
          </AdminCardContent>
        </AdminCard>
      </AdminScrollReveal>

      {/* Recent Activity Feed */}
      <AdminScrollReveal>
        <AdminCard>
          <AdminCardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <AdminCardTitle>Recent Activity</AdminCardTitle>
              <AdminCardDescription>Latest confirmed gifts and payout requests</AdminCardDescription>
            </div>
            <Link
              href="/admin/revenue"
              className="text-xs font-semibold text-[#12372A] hover:underline"
            >
              View all gifts →
            </Link>
          </AdminCardHeader>
          <AdminCardContent className="space-y-2">
            {stats.recentActivity.length === 0 ? (
              <AdminEmptyState
                icon={Gift}
                title="No recent activity"
                description="Confirmed gifts and payout requests will appear here."
              />
            ) : (
              stats.recentActivity.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#EFE8DC] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#111]">{item.title}</span>
                    <span className="text-[#111]/60"> · {item.sub}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip variant={item.kind === "gift" ? "success" : "warning"}>
                      {formatNaira(item.amountKobo)}
                    </StatusChip>
                    <span className="text-[11px] text-[#111]/50 tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </AdminCardContent>
        </AdminCard>
      </AdminScrollReveal>
    </div>
  );
}
