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
import { useAdminData } from "@/components/admin/AdminShell";

export default function AdminGrowthPage() {
  const { data } = useAdminData();

  const funnel = useMemo(() => {
    if (!data) return [];
    const countEvent = (name: string) =>
      data.events.filter((e) => e.event_name === name).length;

    return [
      { stage: "Page view", count: countEvent("page_view") },
      { stage: "Gift started", count: countEvent("gift_start") },
      { stage: "Pay started", count: countEvent("payment_started") },
      { stage: "Paid", count: countEvent("payment_succeeded") },
      { stage: "Tree created", count: countEvent("tree_created") },
      { stage: "Share clicked", count: countEvent("share_clicked") },
    ];
  }, [data]);

  if (!data) return null;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-[#12372A]">Growth Funnel</h1>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Conversion Stages</h2>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
              <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#A8D8EA" stroke="#111" strokeWidth={2} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
