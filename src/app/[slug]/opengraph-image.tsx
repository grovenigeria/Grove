import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import {
  OG_SIZE,
  renderDefaultOgImage,
  renderTreeOgImage,
} from "@/lib/og-render";
import type { TreePurpose } from "@/lib/types";

export const alt = "Grove - Send a gift they can see";
export const size = OG_SIZE;
export const contentType = "image/png";

const PURPOSE_LABELS: Record<TreePurpose, string> = {
  thank: "Thank someone",
  creator: "Support a creator",
  group: "Group gift",
  wedding: "Wedding",
  festive: "Christmas / Eid",
  graduation: "Graduation",
  other: "Gift tree",
};

export default async function TreeOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const payload =
    slug.toLowerCase() === "demo"
      ? DEMO_TREE_PAYLOAD
      : await getPublicTreePayload(slug);

  if (!payload || !payload.tree.is_active || payload.tree.is_frozen) {
    return renderDefaultOgImage();
  }

  const goalPct =
    payload.tree.goal_amount_kobo && payload.totalRaisedKobo !== null
      ? Math.min(
          100,
          Math.round((payload.totalRaisedKobo / payload.tree.goal_amount_kobo) * 100)
        )
      : null;

  return renderTreeOgImage({
    title: payload.tree.title,
    purposeLabel: PURPOSE_LABELS[payload.tree.purpose] ?? "Gift tree",
    goalPct,
  });
}
