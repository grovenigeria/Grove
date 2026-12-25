"use client";

import { useMemo } from "react";
import { AdminPageHeader, useAdminData } from "@/components/admin/AdminShell";
import {
  AdminCard,
  AdminCardContent,
  AdminCardDescription,
  AdminCardHeader,
  AdminCardTitle,
  StatusChip,
} from "@/components/admin/ui";
import {
  AdminScrollReveal,
  AdminStaggerGrid,
  AdminStaggerItem,
  CountUpNumber,
} from "@/components/admin/motion";
import { GrowthFunnelChart } from "@/components/admin/charts";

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
        idx === 0 || prev === 0 ? 0 : Math.max(0, Math.round(((prev - step.count) / prev) * 100));
      return { ...step, dropPct };
    });
  }, [data]);

  if (!data) return null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Growth Funnel"
        description="Visits → Signups → Trees → First gift → Repeat gifts, with step drop-off."
      />

      <AdminStaggerGrid className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {funnel.map((step, idx) => (
          <AdminStaggerItem key={step.stage}>
            <AdminCard>
              <AdminCardContent className="p-4">
                <div className="text-xs font-medium text-[#111]/60">{step.stage}</div>
                <div className="mt-1 font-display text-2xl text-[#12372A]">
                  <CountUpNumber value={step.count} />
                </div>
                <div className="mt-2">
                  {idx === 0 ? (
                    <StatusChip variant="info">Top of funnel</StatusChip>
                  ) : (
                    <StatusChip variant={step.dropPct > 60 ? "warning" : "success"}>
                      -{step.dropPct}% drop
                    </StatusChip>
                  )}
                </div>
              </AdminCardContent>
            </AdminCard>
          </AdminStaggerItem>
        ))}
      </AdminStaggerGrid>

      <AdminScrollReveal>
        <AdminCard>
          <AdminCardHeader>
            <AdminCardTitle>Funnel Conversion</AdminCardTitle>
            <AdminCardDescription>Step-by-step volume across the selected window</AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent>
            <GrowthFunnelChart data={funnel} />
          </AdminCardContent>
        </AdminCard>
      </AdminScrollReveal>
    </div>
  );
}
