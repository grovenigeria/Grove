import { NextRequest, NextResponse } from "next/server";
import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (slug.toLowerCase() === "demo") {
    return NextResponse.json(DEMO_TREE_PAYLOAD);
  }
  const payload = await getPublicTreePayload(slug);

  if (!payload) {
    return NextResponse.json({ error: "Tree not found" }, { status: 404 });
  }

  return NextResponse.json(payload);
}
