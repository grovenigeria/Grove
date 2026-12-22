import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import {
  renderGenericGroveShareCard,
  renderTreeShareCard,
} from "@/lib/share-card";

export const alt = "Grove - Send a gift they can see";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function getTopOptedInGifter(treeId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.rpc("get_tree_top_gifters", {
    p_tree_id: treeId,
    p_limit: 1,
    p_offset: 0,
  });
  if (Array.isArray(data) && data[0]?.display_name) {
    return `@${String(data[0].display_name).replace(/^@/, "")}`;
  }
  return null;
}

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

  const topGifterHandle =
    slug.toLowerCase() === "demo"
      ? "@KEMI_O"
      : await getTopOptedInGifter(payload.tree.id);

  return renderTreeShareCard({
    payload,
    format: "og",
    topGifterHandle,
  });
}
