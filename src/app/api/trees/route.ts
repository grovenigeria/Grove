import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getMaxBoxesPerGift,
  getMaxUnitPriceNaira,
  getMinCustomAmountNaira,
  getMinUnitPriceNaira,
  getPlatformFeePercent,
} from "@/lib/env";
import {
  getDefaultCtaForKind,
  isValidItemIcon,
  normalizeQuickPicks,
} from "@/lib/tree-config";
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
      .max(30)
      .transform((v) => v.toLowerCase().trim())
      .optional(),
    kind: z.enum(["gift", "support", "fundraiser"]).default("gift"),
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
    description: z.string().max(500).nullable().optional(),
    itemName: z.string().min(1).max(30).optional(),
    itemIcon: z.string().max(24).optional(),
    unitPriceNaira: z.number().int().optional(),
    quickPicks: z.array(z.number().int().min(1)).min(1).max(6).optional(),
    allowCustomAmount: z.boolean().default(false),
    deadlineAt: z.string().datetime().nullable().optional(),
    ctaLabel: z.string().max(40).nullable().optional(),
    thankYouMessage: z.string().max(240).nullable().optional(),
    askContributorName: z.enum(["optional", "required"]).default("optional"),
    showPublicWall: z.boolean().default(false),
    showGoalProgress: z.boolean().default(false),
    theme: z.enum(["pop", "calm", "festive"]).default("pop"),
    mode: z.enum(["boxes", "tiers"]).default("boxes"),
    boxPriceNaira: z.number().int().optional(),
    maxBoxesPerGift: z.number().int().min(1).optional(),
    showOnLeaderboard: z.boolean().default(true),
    isAmountsPublic: z.boolean().default(false),
    goalNaira: z.number().int().min(1000).max(50000000).nullable().optional(),
    tiers: z.array(tierInputSchema).min(1).max(6).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("mine") === "1") {
    const supabase = await createClient();
    const admin = createAdminClient();
    if (!supabase || !admin) {
      return NextResponse.json({ hasActiveTree: false, username: null });
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const [treeRes, userRes] = await Promise.all([
      admin
        .from("trees")
        .select("id, slug")
        .eq("owner_id", user.id)
        .eq("is_active", true)
        .is("deleted_at", null)
        .maybeSingle(),
      admin
        .from("users")
        .select("username")
        .eq("id", user.id)
        .maybeSingle(),
    ]);
    const metaUsername =
      typeof user.user_metadata?.username === "string"
        ? user.user_metadata.username.toLowerCase().trim()
        : null;
    return NextResponse.json({
      hasActiveTree: Boolean(treeRes.data),
      activeSlug: treeRes.data?.slug ?? null,
      username: userRes.data?.username ?? metaUsername ?? null,
      maxBoxesPerGift: getMaxBoxesPerGift(),
      minUnitPriceNaira: getMinUnitPriceNaira(),
      maxUnitPriceNaira: getMaxUnitPriceNaira(),
      minCustomAmountNaira: getMinCustomAmountNaira(),
      platformFeePercent: getPlatformFeePercent(),
    });
  }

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
      reason:
        blockReason ??
        "Use 3–30 lowercase letters, numbers, hyphens (-), or underscores (_).",
    });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ available: true, demoCheck: true });
  }

  const [treeRes, userRes] = await Promise.all([
    admin
      .from("trees")
      .select("id")
      .ilike("slug", checkSlug)
      .is("deleted_at", null)
      .maybeSingle(),
    admin
      .from("users")
      .select("id")
      .ilike("username", checkSlug)
      .maybeSingle(),
  ]);

  return NextResponse.json({ available: !treeRes.data && !userRes.data });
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

  const serverMaxBoxes = getMaxBoxesPerGift();
  const minUnitNaira = getMinUnitPriceNaira();
  const maxUnitNaira = getMaxUnitPriceNaira();
  const {
    kind,
    purpose,
    description,
    itemName,
    itemIcon,
    unitPriceNaira,
    quickPicks,
    allowCustomAmount,
    deadlineAt,
    ctaLabel,
    thankYouMessage,
    askContributorName,
    showPublicWall,
    showGoalProgress,
    theme,
    mode,
    maxBoxesPerGift: requestedMaxBoxes,
    showOnLeaderboard,
    isAmountsPublic,
    goalNaira,
    tiers,
  } = parsed.data;
  const maxBoxesPerGift = Math.min(
    requestedMaxBoxes ?? serverMaxBoxes,
    serverMaxBoxes
  );
  const cleanTitle = sanitizeUserText(parsed.data.title, 60);
  const cleanDescription = description ? sanitizeUserText(description, 500) : null;
  if ((kind === "support" || kind === "fundraiser") && (!cleanDescription || cleanDescription.length < 40)) {
    return NextResponse.json(
      { error: "Support and fundraiser pages require a description of at least 40 characters." },
      { status: 400 }
    );
  }

  const resolvedUnitNaira = unitPriceNaira ?? 1000;
  if (resolvedUnitNaira < minUnitNaira || resolvedUnitNaira > maxUnitNaira) {
    return NextResponse.json(
      {
        error: `Unit price must be between ₦${minUnitNaira.toLocaleString()} and ₦${maxUnitNaira.toLocaleString()}.`,
      },
      { status: 400 }
    );
  }

  const cleanItemName = itemName ? sanitizeUserText(itemName, 30) : "Gift box";
  const resolvedIcon = itemIcon && isValidItemIcon(itemIcon) ? itemIcon : "gift";
  const resolvedQuickPicks = normalizeQuickPicks(quickPicks, maxBoxesPerGift);
  const cleanCta = ctaLabel ? sanitizeUserText(ctaLabel, 40) : getDefaultCtaForKind(kind);
  const cleanThankYou = thankYouMessage ? sanitizeUserText(thankYouMessage, 240) : null;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: userRow } = await admin
    .from("users")
    .select("is_banned, username")
    .eq("id", user.id)
    .maybeSingle();

  if (userRow?.is_banned) {
    return NextResponse.json({ error: "Your account cannot create new trees." }, { status: 403 });
  }

  // Enforce one active tree per user
  const { data: activeTree } = await admin
    .from("trees")
    .select("id, slug")
    .eq("owner_id", user.id)
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (activeTree) {
    return NextResponse.json(
      {
        error: `You already have an active Grove tree (grove.ng/${activeTree.slug}). Each account can have one active tree at a time.`,
        existingSlug: activeTree.slug,
      },
      { status: 409 }
    );
  }

  // Determine slug from signup username (or fallback to validated slug for legacy accounts)
  const metaUsername =
    typeof user.user_metadata?.username === "string"
      ? user.user_metadata.username.toLowerCase().trim()
      : "";
  const resolvedSlug = (
    userRow?.username ||
    metaUsername ||
    parsed.data.slug ||
    ""
  )
    .toLowerCase()
    .trim();

  const blockReason = isBlockedSlugOrTitle(resolvedSlug, cleanTitle);
  if (!isValidSlug(resolvedSlug) || blockReason) {
    return NextResponse.json(
      { error: blockReason ?? "Your tree username must be 3–30 lowercase letters, numbers, - or _." },
      { status: 400 }
    );
  }

  const [{ data: existingSlug }, { data: existingUsername }] = await Promise.all([
    admin
      .from("trees")
      .select("id")
      .ilike("slug", resolvedSlug)
      .is("deleted_at", null)
      .maybeSingle(),
    admin
      .from("users")
      .select("id")
      .ilike("username", resolvedSlug)
      .neq("id", user.id)
      .maybeSingle(),
  ]);

  if (existingSlug || existingUsername) {
    return NextResponse.json({ error: "That tree link is already taken." }, { status: 409 });
  }

  await admin.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      username: userRow?.username || resolvedSlug,
      display_name:
        (user.user_metadata?.full_name as string | undefined) ??
        resolvedSlug ??
        user.email?.split("@")[0] ??
        "Grove Owner",
    },
    { onConflict: "id" }
  );

  const { data: createdTree, error: treeErr } = await admin
    .from("trees")
    .insert({
      owner_id: user.id,
      slug: resolvedSlug,
      title: cleanTitle,
      kind,
      purpose,
      description: cleanDescription,
      item_name: cleanItemName || "Gift box",
      item_icon: resolvedIcon,
      quick_picks: resolvedQuickPicks,
      allow_custom_amount: allowCustomAmount,
      deadline_at: deadlineAt ?? null,
      cta_label: cleanCta,
      thank_you_message: cleanThankYou,
      ask_contributor_name: askContributorName,
      show_public_wall: showPublicWall,
      show_goal_progress: showGoalProgress,
      theme,
      mode,
      box_price_kobo: resolvedUnitNaira * 100,
      max_boxes_per_gift: maxBoxesPerGift,
      show_on_leaderboard: showOnLeaderboard,
      goal_amount_kobo: goalNaira ? goalNaira * 100 : null,
      is_amounts_public: Boolean(isAmountsPublic),
      is_active: true,
    })
    .select("id, slug")
    .single();

  if (treeErr || !createdTree) {
    if (treeErr?.code === "23505") {
      return NextResponse.json(
        {
          error:
            "You already have an active Grove tree, or that username is already taken.",
        },
        { status: 409 }
      );
    }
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
