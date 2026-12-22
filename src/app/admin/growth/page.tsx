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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function AdminGrowthPage() {
  const { data } = useAdminData();

  const funnel = useMemo(() => {
    if (!data) return [];
    const visits = data.events.filter((e) => e.event_name === "page_view").length;
    const signups = data.users.length;
    const trees = data.trees.length;

    const giftsByTree = new Map<string, number>();
    for (const g of data.gifts) {
      if (g.status === "confirmed") {
        giftsByTree.set(g.tree_id, (giftsByTree.get(g.tree_id) ?? 0) + 1);
      }
    }
    const firstGiftTrees = giftsByTree.size;
    const repeatTrees = Array.from(giftsByTree.values()).filter((c) => c >= 2).length;

    const raw = [
      { stage: "Visits", count: visits },
      { stage: "Signups", count: signups },
      { stage: "Trees", count: trees },
      { stage: "First gift", count: firstGiftTrees },
      { stage: "Repeat (2+)", count: repeatTrees },
    ];

    return raw.map((step, idx) => {
      const prev = idx > 0 ? raw[idx - 1].count : step.count;
      const dropPct =
        idx === 0 || prev === 0
          ? 0
          : Math.max(0, Math.round(((prev - step.count) / prev) * 100));
      return { ...step, dropPct };
    });
  }, [data]);

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-[#12372A]">Growth Funnel</h1>
        <p className="text-xs font-medium text-[#111]/65">
          Visits → Signups → Trees → First gift → Repeat gifts, with step drop-off.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {funnel.map((step, idx) => (
          <Card key={step.stage}>
            <CardContent className="p-4">
              <div className="text-xs font-bold uppercase text-[#111]/60">{step.stage}</div>
              <div className="mt-1 font-display text-3xl text-[#12372A] tabular-nums">
                {step.count.toLocaleString()}
              </div>
              {idx > 0 && (
                <div className="mt-2">
                  <Badge variant={step.dropPct > 60 ? "warning" : "info"}>
                    {step.dropPct}% drop-off
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Funnel Conversion</CardTitle>
          <CardDescription>Volume across each lifecycle milestone</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  fill="#A8D8EA"
                  stroke="#111"
                  strokeWidth={2}
                  radius={[10, 10, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
