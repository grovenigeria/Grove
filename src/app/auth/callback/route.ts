import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { extractAuthErrorCode, logAuthRedirectDecision } from "@/lib/auth-session";

export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl;
  const code = searchParams.get("code");
  const rawNext =
    searchParams.get("next") || searchParams.get("redirectTo") || "/dashboard";
  const safeNext = rawNext.startsWith("/") ? rawNext : "/dashboard";

  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto") || "https";
  const baseUrl =
    process.env.NODE_ENV === "development"
      ? origin
      : forwardedHost
        ? `${forwardedProto}://${forwardedHost}`
        : process.env.NEXT_PUBLIC_APP_URL || origin;

  if (code) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        logAuthRedirectDecision({
          reason: "auth_callback_exchange_failed",
          route: "/auth/callback",
          errorCode: extractAuthErrorCode(error),
        });
        const failPath =
          safeNext === "/reset-password"
            ? "/reset-password?error=auth_callback_failed"
            : "/login?error=auth_callback_failed";
        return NextResponse.redirect(new URL(failPath, baseUrl));
      }
    }
  }

  return NextResponse.redirect(new URL(safeNext, baseUrl));
}
