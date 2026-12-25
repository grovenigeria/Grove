"use client";

import dynamic from "next/dynamic";
import { AdminSkeleton } from "@/components/admin/ui";

export const SparklineChart = dynamic(
  () => import("@/components/admin/charts-inner").then((m) => m.SparklineChartInner),
  { ssr: false, loading: () => <AdminSkeleton className="h-10 w-16 shrink-0" /> }
);

export const RevenueAreaChart = dynamic(
  () => import("@/components/admin/charts-inner").then((m) => m.RevenueAreaChartInner),
  { ssr: false, loading: () => <AdminSkeleton className="h-64 w-full" /> }
);

export const GiftsBarChart = dynamic(
  () => import("@/components/admin/charts-inner").then((m) => m.GiftsBarChartInner),
  { ssr: false, loading: () => <AdminSkeleton className="h-64 w-full" /> }
);

export const PayoutStatusDonut = dynamic(
  () => import("@/components/admin/charts-inner").then((m) => m.PayoutStatusDonutInner),
  { ssr: false, loading: () => <AdminSkeleton className="h-52 w-full" /> }
);

export const GrowthFunnelChart = dynamic(
  () => import("@/components/admin/charts-inner").then((m) => m.GrowthFunnelChartInner),
  { ssr: false, loading: () => <AdminSkeleton className="h-72 w-full" /> }
);

export const LiveSessionsChart = dynamic(
  () => import("@/components/admin/charts-inner").then((m) => m.LiveSessionsChartInner),
  { ssr: false, loading: () => <AdminSkeleton className="h-72 w-full" /> }
);
