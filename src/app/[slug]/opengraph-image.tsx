import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import {
  renderGenericGroveShareCard,
  renderTreeShareCard,
} from "@/lib/share-card";

export const alt = "Grove — Collect gifts, donations and contributions with one link";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function TreeOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const payload =
    slug.toLowerCase() === "demo"
      ? {
          ...DEMO_TREE_PAYLOAD,
          tree: { ...DEMO_TREE_PAYLOAD.tree, include_wishes_on_share: true },
        }
      : await getPublicTreePayload(slug);

  if (!payload || !payload.tree.is_active || payload.tree.is_frozen) {
    return renderGenericGroveShareCard("og");
  }

  return renderTreeShareCard({
    payload,
    format: "og",
    topGifterHandle: null,
  });
}
