import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { computeDeterministicOrnamentPlacements } from "@/lib/tree-placement";
import { getGrowthStage, getGroveSaplingCount, getTreeScale } from "@/lib/growth";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => null),
}));

import { GET as leaderboardGet } from "@/app/api/leaderboard/route";

describe("Deterministic ornament placement & growth stages", () => {
  it("produces deterministic coordinates per stage and keeps ornaments inside stage canopy", () => {
    const slots = [0, 1, 2, 3, 4, 5];
    const stage3 = computeDeterministicOrnamentPlacements(slots, 3);
    const stage8 = computeDeterministicOrnamentPlacements(slots, 8);
    const stage8Again = computeDeterministicOrnamentPlacements(slots, 8);

    for (const s of slots) {
      expect(stage8.get(s)).toEqual(stage8Again.get(s));
      const p3 = stage3.get(s)!;
      const p8 = stage8.get(s)!;
      // Stage 3 sapling canopy sits lower/narrower than stage 8 grand canopy
      expect(p3.yPct).toBeGreaterThanOrEqual(24);
      expect(p3.yPct).toBeLessThanOrEqual(46);
      expect(p8.yPct).toBeGreaterThanOrEqual(14);
      expect(p8.yPct).toBeLessThanOrEqual(47);
    }
  });

  it("maps box counts to the 8 realistic stages and grove companions", () => {
    expect(getGrowthStage(0).stageNumber).toBe(1);
    expect(getGrowthStage(1).stageNumber).toBe(2);
    expect(getGrowthStage(5).stageNumber).toBe(3);
    expect(getGrowthStage(15).stageNumber).toBe(4);
    expect(getGrowthStage(30).stageNumber).toBe(5);
    expect(getGrowthStage(60).stageNumber).toBe(6);
    expect(getGrowthStage(120).stageNumber).toBe(7);
    expect(getGrowthStage(250).stageNumber).toBe(8);
    expect(getTreeScale(15)).toBe(1);
    expect(getTreeScale(20)).toBeGreaterThan(1);
    expect(getTreeScale(20)).toBeLessThanOrEqual(1.04);
    expect(getGroveSaplingCount(1000)).toBeGreaterThan(0);
    expect(getGroveSaplingCount(100000)).toBeLessThanOrEqual(12);
  });
});

describe("Leaderboard privacy", () => {
  it("returns only Top Trees (slug, title, boxes, rank) — never giver names, emails, or amounts", async () => {
    const res = await leaderboardGet(
      new NextRequest("http://localhost:3000/api/leaderboard?scope=global")
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    const raw = JSON.stringify(body);
    expect(raw).not.toContain("email");
    expect(raw).not.toContain("amount_kobo");
    expect(raw).not.toContain("₦");
    expect(body.gifters).toBeUndefined();
    expect(Array.isArray(body.trees)).toBe(true);
    expect(Object.keys(body.trees[0])).toEqual(["rank", "slug", "title", "boxes"]);
  });
});
