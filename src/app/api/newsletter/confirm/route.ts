import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token")?.trim();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";

  if (!token || token.length < 16 || token.length > 128) {
    return NextResponse.redirect(new URL("/?newsletter=invalid", appUrl));
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.redirect(new URL("/?newsletter=confirmed", appUrl));
  }

  const { data: subscriber } = await admin
    .from("newsletter_subscribers")
    .select("id, confirmed")
    .eq("confirm_token", token)
    .maybeSingle();

  if (!subscriber) {
    return NextResponse.redirect(new URL("/?newsletter=invalid", appUrl));
  }

  if (!subscriber.confirmed) {
    await admin
      .from("newsletter_subscribers")
      .update({
        confirmed: true,
        confirmed_at: new Date().toISOString(),
        confirm_token: null,
      })
      .eq("id", subscriber.id);
  }

  return NextResponse.redirect(new URL("/?newsletter=confirmed", appUrl));
}
