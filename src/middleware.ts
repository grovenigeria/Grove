import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { validateRuntimeEnv } from "@/lib/env";
import {
  extractAuthErrorCode,
  hasSupabaseSessionCookie,
  logAuthRedirectDecision,
} from "@/lib/auth-session";

const PROTECTED_PREFIXES = ["/dashboard", "/new"];
const AUTH_MATCH_PREFIXES = ["/dashboard", "/new", "/admin", "/signin", "/login", "/signup"];

function buildCsp(): string {
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    "https://js.paystack.co",
    "https://challenges.cloudflare.com",
    "https://us.i.posthog.com",
    "https://eu.i.posthog.com",
    "https://va.vercel-scripts.com",
    isDev ? "'unsafe-eval'" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const connectSrc = [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://api.paystack.co",
    "https://api.velvpay.com",
    "https://challenges.cloudflare.com",
    "https://us.i.posthog.com",
    "https://eu.i.posthog.com",
    "https://*.ingest.sentry.io",
    "https://*.ingest.us.sentry.io",
    "https://vitals.vercel-insights.com",
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://*.supabase.co",
    `connect-src ${connectSrc}`,
    "frame-src https://checkout.paystack.com https://velvpay.com https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.paystack.com https://velvpay.com",
  ].join("; ");
}

export async function middleware(request: NextRequest) {
  validateRuntimeEnv();

  const csp = buildCsp();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", csp);

  const { pathname, search } = request.nextUrl;
  const needsAuthCheck = AUTH_MATCH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  if (needsAuthCheck && url && anon) {
    const supabase = createServerClient(url, anon, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({
            request: { headers: requestHeaders },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    const confirmedUser = user && user.email_confirmed_at ? user : null;

    const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
    if (isAdminRoute && !confirmedUser) {
      const notFoundRes = NextResponse.rewrite(new URL("/_not-found", request.url), {
        status: 404,
      });
      notFoundRes.headers.set("Content-Security-Policy", csp);
      notFoundRes.headers.set("X-Robots-Tag", "noindex, nofollow");
      notFoundRes.headers.set("Cache-Control", "no-store, max-age=0");
      return notFoundRes;
    }

    const isProtected = PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

    if (isProtected && !confirmedUser) {
      const hasCookie = hasSupabaseSessionCookie(request.cookies.getAll());
      if (hasCookie && (authError || !user)) {
        // Keep the route when a session cookie exists so the client can retry or show the session banner
        logAuthRedirectDecision({
          reason: "middleware_cookie_present_kept_route",
          route: pathname,
          errorCode: authError ? extractAuthErrorCode(authError) : "unverified_with_cookie",
        });
      } else {
        logAuthRedirectDecision({
          reason: user ? "middleware_unconfirmed_email" : "middleware_no_session_cookie",
          route: pathname,
          errorCode: authError ? extractAuthErrorCode(authError) : "no_cookie",
        });
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("redirectTo", `${pathname}${search}`);
        const redirectRes = NextResponse.redirect(loginUrl);
        redirectRes.headers.set("Content-Security-Policy", csp);
        return redirectRes;
      }
    }
  }

  response.headers.set("Content-Security-Policy", csp);
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/admin")
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store, max-age=0");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|art/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
