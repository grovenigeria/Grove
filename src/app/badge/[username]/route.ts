import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDefaultBadgeLabel, renderGroveBadgeSvg } from "@/lib/badge-svg";
import type { TreeKind } from "@/lib/types";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const { username: rawParam } = await context.params;
  const slug = rawParam.replace(/\.svg$/i, "").trim().toLowerCase();
  const variant =
    req.nextUrl.searchParams.get("variant") === "compact" ? "compact" : "full";

  let label = "Support on Grove";
  let itemIcon: string | undefined = "gift";

  const admin = createAdminClient();
  if (admin && /^[a-z0-9_-]{3,30}$/.test(slug)) {
    const { data: tree } = await admin
      .from("trees")
      .select("kind, cta_label, item_icon, is_active, is_frozen, deleted_at")
      .eq("slug", slug)
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle();

    if (tree && !tree.is_frozen) {
      const kind =
        tree.kind === "support" || tree.kind === "fundraiser"
          ? (tree.kind as TreeKind)
          : "gift";
      label = tree.cta_label?.trim() || getDefaultBadgeLabel(kind);
      itemIcon = tree.item_icon || "gift";
    }
  }

  const svg = renderGroveBadgeSvg({
    label,
    itemIcon,
    variant,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
