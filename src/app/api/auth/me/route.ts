import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getVerifiedAdmin } from "@/lib/admin-auth";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ authenticated: false, isAdmin: false });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ authenticated: false, isAdmin: false });
  }

  const admin = await getVerifiedAdmin();
  if (!admin) {
    return NextResponse.json({ authenticated: true, isAdmin: false });
  }

  return NextResponse.json({
    authenticated: true,
    isAdmin: true,
    adminHref: "/admin",
  });
}
