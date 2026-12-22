import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/csrf";
import { sendEmailChangeAlertEmail } from "@/lib/email";

const schema = z.object({ newEmail: z.string().email() }).strict();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: true });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const [local, domain] = parsed.data.newEmail.split("@");
  const masked = `${local.slice(0, 2)}***@${domain}`;
  await sendEmailChangeAlertEmail({ oldEmail: user.email, newEmailMasked: masked });

  return NextResponse.json({ ok: true });
}
