import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/csrf";
import { logAuditEvent } from "@/lib/logger";
import { detectSafeImageType, MAX_TREE_MEDIA_BYTES } from "@/lib/media-upload";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { slug } = await context.params;
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: tree } = await admin
    .from("trees")
    .select("id, owner_id")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (!tree || tree.owner_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const kind = formData.get("kind");
  const file = formData.get("file");

  if (kind !== "cover" && kind !== "avatar") {
    return NextResponse.json({ error: "Media kind must be cover or avatar." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image file is required." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_TREE_MEDIA_BYTES) {
    return NextResponse.json(
      { error: "Image must be under 2 MB." },
      { status: 400 }
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const detected = detectSafeImageType(bytes);
  if (!detected) {
    return NextResponse.json(
      { error: "Only PNG, JPEG, or WebP images are allowed." },
      { status: 400 }
    );
  }

  // Random server-generated filename with no user-controlled path segments
  const objectPath = `${tree.id}/${randomUUID()}.${detected.ext}`;
  const { error: uploadErr } = await admin.storage
    .from("tree-media")
    .upload(objectPath, bytes, {
      contentType: detected.mime,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: "Could not upload image. Ensure the tree-media bucket exists." },
      { status: 500 }
    );
  }

  const { data: pub } = admin.storage.from("tree-media").getPublicUrl(objectPath);
  const publicUrl = pub.publicUrl;

  const column = kind === "cover" ? "cover_image_url" : "avatar_url";
  await admin.from("trees").update({ [column]: publicUrl }).eq("id", tree.id);

  await logAuditEvent({
    actorId: user.id,
    actorEmail: user.email ?? null,
    actorRole: "owner",
    action: "tree_media_updated",
    targetType: "tree",
    targetId: tree.id,
    metadata: { kind },
  });

  revalidatePath("/dashboard");
  revalidatePath(`/${slug}`);
  revalidatePath(`/${slug}/opengraph-image`);
  revalidatePath(`/api/trees/${slug}/share`);

  return NextResponse.json({ url: publicUrl });
}
