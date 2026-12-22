import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/csrf";
import { sendPasswordChangedEmail } from "@/lib/email";
import type { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ ok: true });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user?.email) {
    await sendPasswordChangedEmail({ email: user.email });
  }

  return NextResponse.json({ ok: true });
}
