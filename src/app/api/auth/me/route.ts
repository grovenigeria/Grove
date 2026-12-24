import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getVerifiedAdmin } from "@/lib/admin-auth";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Vary: "Cookie",
};

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { authenticated: false, isAdmin: false },
      { headers: NO_STORE_HEADERS }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { authenticated: false, isAdmin: false },
      { headers: NO_STORE_HEADERS }
    );
  }

  const admin = await getVerifiedAdmin();
  if (!admin) {
    return NextResponse.json(
      { authenticated: true, isAdmin: false },
      { headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      isAdmin: true,
      adminHref: "/admin",
    },
    { headers: NO_STORE_HEADERS }
  );
}
