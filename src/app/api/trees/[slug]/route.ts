import { NextRequest, NextResponse } from "next/server";
import { getPublicTreePayload } from "@/lib/tree-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const payload = await getPublicTreePayload(slug);

  if (!payload) {
    return NextResponse.json({ error: "Tree not found" }, { status: 404 });
  }

  return NextResponse.json(payload);
}
