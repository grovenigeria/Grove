import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimitSliding } from "@/lib/rate-limit";
import { hashIp } from "@/lib/logger";

export interface LeaderboardTreeRow {
  rank: number;
  slug: string;
  title: string;
  boxes: number;
}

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
  const treeId = sp.get("treeId");
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || 20)));

  const headers = {
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
  };

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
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
    return NextResponse.json({ gifters: [], page }, { headers });
  }

  const { data: topRows, error: topErr } = await admin.rpc("get_top_trees", {
    p_limit: Math.min(20, limit),
    p_offset: (page - 1) * limit,
  });

  const rows =
    !topErr && Array.isArray(topRows)
      ? topRows
      : (
          await admin.rpc("get_fastest_growing_trees", {
            p_limit: Math.min(20, limit),
            p_offset: 0,
          })
        ).data ?? [];

  const trees: LeaderboardTreeRow[] = rows.map(
    (r: { rank: number; slug: string; title: string; boxes: number }) => ({
      rank: Number(r.rank),
      slug: String(r.slug),
      title: String(r.title),
      boxes: Number(r.boxes),
    })
  );

  return NextResponse.json({ trees, page }, { headers });
}
