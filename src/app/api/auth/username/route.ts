import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUsername, sanitizeUserText } from "@/lib/security";
import { isBlockedSlugOrTitle } from "@/lib/blocklist";
import { verifySameOrigin } from "@/lib/csrf";
import { rateLimitSliding } from "@/lib/rate-limit";
import { hashIp, logStructured } from "@/lib/logger";

const saveUsernameSchema = z
  .object({
    username: z
      .string()
      .min(3)
      .max(30)
      .transform((v) => v.toLowerCase().trim()),
  })
  .strict();

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await rateLimitSliding(`username:check:${hashIp(ip)}`, 30, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many username checks. Slow down." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const raw = req.nextUrl.searchParams.get("check")?.toLowerCase().trim() ?? "";
  if (!raw) {
    return NextResponse.json({ error: "Missing check query" }, { status: 400 });
  }

  const blockReason = isBlockedSlugOrTitle(raw);
  if (!isValidUsername(raw) || blockReason) {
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

  const [userRes, treeRes] = await Promise.all([
    admin
      .from("users")
      .select("id")
      .ilike("username", raw)
      .maybeSingle(),
    admin
      .from("trees")
      .select("id")
      .ilike("slug", raw)
      .is("deleted_at", null)
      .maybeSingle(),
  ]);

  return NextResponse.json({
    available: !userRes.data && !treeRes.data,
    reason:
      userRes.data || treeRes.data ? "That username is already taken." : undefined,
  });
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = saveUsernameSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Use 3–30 lowercase letters, numbers, hyphens, or underscores." },
      { status: 400 }
    );
  }

  const username = parsed.data.username;
  const blockReason = isBlockedSlugOrTitle(username);
  if (!isValidUsername(username) || blockReason) {
    return NextResponse.json(
      { error: blockReason ?? "That username is reserved or invalid." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [takenUser, takenTree] = await Promise.all([
    admin
      .from("users")
      .select("id")
      .ilike("username", username)
      .neq("id", user.id)
      .maybeSingle(),
    admin
      .from("trees")
      .select("id, owner_id")
      .ilike("slug", username)
      .is("deleted_at", null)
      .maybeSingle(),
  ]);

  if (takenUser.data || (takenTree.data && takenTree.data.owner_id !== user.id)) {
    return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
  }

  const displayName =
    sanitizeUserText((user.user_metadata?.full_name as string | undefined) || "", 40) ||
    username;

  const { error: upsertErr } = await admin.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      username,
      display_name: displayName,
    },
    { onConflict: "id" }
  );

  if (upsertErr) {
    logStructured("error", "auth.username.save_failed", {
      userId: user.id,
      code: upsertErr.code,
      message: upsertErr.message,
    });
    if (upsertErr.code === "23505") {
      return NextResponse.json(
        { error: "That username is already taken." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Something went wrong, try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ username });
}
