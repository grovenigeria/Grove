import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimitSliding } from "@/lib/rate-limit";
import { hashIp } from "@/lib/logger";

export interface LeaderboardGifterRow {
  rank: number;
  displayName: string;
  boxes: number;
}

export interface LeaderboardTreeRow {
  rank: number;
  slug: string;
  title: string;
  boxes: number;
}

const DEMO_TOP_GIFTERS: LeaderboardGifterRow[] = [
  { rank: 1, displayName: "Tunde", boxes: 10 },
  { rank: 2, displayName: "Amaka", boxes: 8 },
  { rank: 3, displayName: "Block C", boxes: 6 },
  { rank: 4, displayName: "Chidi", boxes: 6 },
  { rank: 5, displayName: "Sade", boxes: 5 },
];

const DEMO_FASTEST_TREES: LeaderboardTreeRow[] = [
  { rank: 1, slug: "demo", title: "Thank You, Mrs. Adeyemi", boxes: 40 },
];

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await rateLimitSliding(`leaderboard:${hashIp(ip)}`, 60, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many leaderboard requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const sp = req.nextUrl.searchParams;
  const scope = sp.get("scope") || "global";
  const period = sp.get("period") === "month" ? "month" : "all";
  const treeId = sp.get("treeId");
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || 20)));
  const offset = (page - 1) * limit;

  const headers = {
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
  };

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        gifters: DEMO_TOP_GIFTERS.slice(offset, offset + limit),
        trees: DEMO_FASTEST_TREES,
        page,
      },
      { headers }
    );
  }

  if (scope === "top_trees") {
    const topLimit = Math.min(10, limit);
    let rows: Array<{ rank: number; slug: string; title: string; boxes: number }> = [];
    const { data, error } = await admin.rpc("get_top_trees", {
      p_limit: topLimit,
      p_offset: 0,
    });
    if (!error && Array.isArray(data)) {
      rows = data;
    } else {
      const { data: fallbackData } = await admin.rpc("get_fastest_growing_trees", {
        p_limit: topLimit,
        p_offset: 0,
      });
      rows = Array.isArray(fallbackData) ? fallbackData : [];
    }

    const trees: LeaderboardTreeRow[] = rows.map(
      (r: { rank: number; slug: string; title: string; boxes: number }) => ({
        rank: Number(r.rank),
        slug: String(r.slug),
        title: String(r.title),
        boxes: Number(r.boxes),
      })
    );
    return NextResponse.json({ trees }, { headers });
  }

  if (scope === "tree" && treeId) {
    if (treeId === "00000000-0000-4000-8000-000000000001") {
      return NextResponse.json(
        { gifters: DEMO_TOP_GIFTERS.slice(offset, offset + limit), page },
        { headers }
      );
    }

    const { data } = await admin.rpc("get_tree_top_gifters", {
      p_tree_id: treeId,
      p_limit: limit,
      p_offset: offset,
    });

    const gifters: LeaderboardGifterRow[] = (data ?? []).map(
      (r: { rank: number; display_name: string; boxes: number }) => ({
        rank: Number(r.rank),
        displayName: String(r.display_name),
        boxes: Number(r.boxes),
      })
    );

    return NextResponse.json({ gifters, page }, { headers });
  }

  const [giftersRes, treesRes] = await Promise.all([
    admin.rpc("get_global_top_gifters", {
      p_period: period,
      p_limit: limit,
      p_offset: offset,
    }),
    admin.rpc("get_fastest_growing_trees", {
      p_limit: 10,
      p_offset: 0,
    }),
  ]);

  const gifters: LeaderboardGifterRow[] = (giftersRes.data ?? []).map(
    (r: { rank: number; display_name: string; boxes: number }) => ({
      rank: Number(r.rank),
      displayName: String(r.display_name),
      boxes: Number(r.boxes),
    })
  );

  const trees: LeaderboardTreeRow[] = (treesRes.data ?? []).map(
    (r: { rank: number; slug: string; title: string; boxes: number }) => ({
      rank: Number(r.rank),
      slug: String(r.slug),
      title: String(r.title),
      boxes: Number(r.boxes),
    })
  );

  return NextResponse.json({ gifters, trees, page }, { headers });
}
