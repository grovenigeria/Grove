import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidSlug, sanitizeUserText } from "@/lib/security";
import { isBlockedSlugOrTitle } from "@/lib/blocklist";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { hashIp } from "@/lib/logger";

const tierInputSchema = z
  .object({
    label: z.string().min(1).max(30),
    amountNaira: z.number().int().min(500).max(200000),
    ornamentType: z.enum(["leaf", "lantern", "fruit", "heart"]),
  })
  .strict();

const createTreeSchema = z
  .object({
    title: z.string().min(3, "Title must be at least 3 characters.").max(60),
    slug: z
      .string()
      .min(3)
      .max(36)
      .transform((v) => v.toLowerCase().trim()),
    purpose: z
      .enum([
        "thank",
        "creator",
        "group",
        "wedding",
        "festive",
        "graduation",
        "other",
      ])
      .default("thank"),
    theme: z.enum(["pop", "calm", "festive"]).default("pop"),
    mode: z.enum(["boxes", "tiers"]).default("boxes"),
    boxPriceNaira: z.number().int().min(500).max(50000).default(1000),
    maxBoxesPerGift: z.number().int().min(1).max(50).default(50),
    goalNaira: z.number().int().min(1000).max(50000000).nullable().optional(),
    tiers: z.array(tierInputSchema).min(1).max(6).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await rateLimitSliding(`slug:check:${hashIp(ip)}`, 30, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many slug checks. Slow down." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const checkSlug = req.nextUrl.searchParams.get("checkSlug")?.toLowerCase().trim();
  if (!checkSlug) {
    return NextResponse.json({ error: "Missing checkSlug query" }, { status: 400 });
  }

  const blockReason = isBlockedSlugOrTitle(checkSlug);
  if (!isValidSlug(checkSlug) || blockReason) {
    return NextResponse.json({
      available: false,
      reason: blockReason ?? "Use 3–36 lowercase letters, numbers, or hyphens.",
    });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ available: true, demoCheck: true });
  }

  const { data } = await admin
    .from("trees")
    .select("id")
    .eq("slug", checkSlug)
    .is("deleted_at", null)
    .maybeSingle();

  return NextResponse.json({ available: !data });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const rl = await rateLimitSliding(`trees:create:${user.id}`, 10, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Tree creation limit reached. Try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createTreeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid tree details." },
      { status: 400 }
    );
  }

  const { slug, purpose, theme, mode, boxPriceNaira, maxBoxesPerGift, goalNaira, tiers } =
    parsed.data;
  const cleanTitle = sanitizeUserText(parsed.data.title, 60);

  const blockReason = isBlockedSlugOrTitle(slug, cleanTitle);
  if (!isValidSlug(slug) || blockReason) {
    return NextResponse.json(
      { error: blockReason ?? "That tree link is reserved or invalid." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  // Check if user is banned
  const { data: userRow } = await admin
    .from("users")
    .select("is_banned")
    .eq("id", user.id)
    .maybeSingle();

  if (userRow?.is_banned) {
    return NextResponse.json({ error: "Your account cannot create new trees." }, { status: 403 });
  }

  await admin.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      display_name:
        (user.user_metadata?.full_name as string | undefined) ??
        user.email?.split("@")[0] ??
        "Grove Owner",
    },
    { onConflict: "id" }
  );

  const { data: existingSlug } = await admin
    .from("trees")
    .select("id")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (existingSlug) {
    return NextResponse.json({ error: "That tree link is already taken." }, { status: 409 });
  }

  const { data: createdTree, error: treeErr } = await admin
    .from("trees")
    .insert({
      owner_id: user.id,
      slug,
      title: cleanTitle,
      purpose,
      theme,
      mode,
      box_price_kobo: boxPriceNaira * 100,
      max_boxes_per_gift: maxBoxesPerGift,
      goal_amount_kobo: goalNaira ? goalNaira * 100 : null,
      is_amounts_public: false,
      is_active: true,
    })
    .select("id, slug")
    .single();

  if (treeErr || !createdTree) {
    return NextResponse.json(
      { error: treeErr?.message || "Could not create tree." },
      { status: 500 }
    );
  }

  const tierList =
    tiers && tiers.length > 0
      ? tiers
      : [
          { label: "Leaf", amountNaira: 500, ornamentType: "leaf" as const },
          { label: "Lantern", amountNaira: 1000, ornamentType: "lantern" as const },
          { label: "Fruit", amountNaira: 2000, ornamentType: "fruit" as const },
          { label: "Heart", amountNaira: 5000, ornamentType: "heart" as const },
        ];

  const tierRows = tierList.map((t, idx) => ({
    tree_id: createdTree.id,
    label: sanitizeUserText(t.label, 30) || `Tier ${idx + 1}`,
    amount_kobo: t.amountNaira * 100,
    ornament_type: t.ornamentType,
    sort_order: idx,
  }));

  await admin.from("gift_tiers").insert(tierRows);

  return NextResponse.json({ slug: createdTree.slug, id: createdTree.id }, { status: 201 });
}
