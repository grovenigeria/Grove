export interface AuthSessionClient {
  auth: {
    getSession: () => Promise<{
      data: { session: unknown | null };
      error?: unknown;
    }>;
    getUser: () => Promise<{
      data: { user: { id: string; email_confirmed_at?: string | null } | null };
      error?: unknown;
    }>;
    refreshSession: () => Promise<{
      data: { session: unknown | null };
      error?: unknown;
    }>;
  };
}

export type SessionRecoveryResult =
  | { status: "recovered" }
  | { status: "transient_error"; errorCode: string }
  | { status: "invalid"; errorCode: string };

export function extractAuthErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "unknown";
  const e = error as { code?: unknown; name?: unknown; status?: unknown; message?: unknown };
  if (typeof e.code === "string" && e.code.trim()) return e.code.trim();
  if (typeof e.name === "string" && e.name.trim()) return e.name.trim();
  if (typeof e.status === "number") return `http_${e.status}`;
  if (typeof e.message === "string" && e.message.trim()) return e.message.slice(0, 64);
  return "unknown";
}

/**
 * Returns true when an auth failure is likely transient (network glitch,
 * timeout, 5xx, rate-limit, or Supabase AuthRetryableFetchError) rather than
 * a confirmed invalid/expired session.
 */
export function isTransientAuthError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof TypeError) return true;
  if (typeof error !== "object") return false;

  const e = error as {
    name?: unknown;
    code?: unknown;
    status?: unknown;
    message?: unknown;
    __isAuthError?: unknown;
  };

  const name = typeof e.name === "string" ? e.name.toLowerCase() : "";
  const code = typeof e.code === "string" ? e.code.toLowerCase() : "";
  const message = typeof e.message === "string" ? e.message.toLowerCase() : "";
  const status = typeof e.status === "number" ? e.status : undefined;

  if (
    code === "refresh_token_not_found" ||
    code === "refresh_token_already_used" ||
    code === "invalid_grant" ||
    code === "session_not_found" ||
    code === "bad_jwt" ||
    name === "authsessionmissingerror"
  ) {
    return false;
  }

  if (
    name === "authretryablefetcherror" ||
    status === 429 ||
    (status !== undefined && status >= 500) ||
    status === 0
  ) {
    return true;
  }

  if (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("failed to fetch")
  ) {
    return true;
  }

  return false;
}

/**
 * Structured log line (no tokens, emails, or PII) for every sign-out or
 * redirect-to-login decision.
 */
export function logAuthRedirectDecision(params: {
  reason: string;
  route: string;
  errorCode?: string;
}) {
  try {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: "warn",
        event: "auth.signout_or_redirect",
        reason: params.reason,
        route: params.route,
        errorCode: params.errorCode ?? "none",
      })
    );
  } catch {
    // Ignore logging failures
  }
}

/**
 * Called after an API route returns 401. Distinguishes a concurrent token-refresh
 * race or transient network/auth error from a genuinely dead session so we never
 * sign out or redirect to /login on a transient failure.
 */
export function hasSupabaseSessionCookie(
  cookies: Array<{ name: string; value: string }>
): boolean {
  return cookies.some(
    (c) =>
      c.name.startsWith("sb-") &&
      c.name.includes("-auth-token") &&
      Boolean(c.value)
  );
}

/**
 * Shared client-side auth failure handler for 401 responses or missing sessions.
 * Retries once quietly via verifyClientSessionAfter401 and returns:
 * - "recovered" if the session is valid after retry
 * - "transient" if a network/5xx/retryable error occurred
 * - "expired" if the session is confirmed invalid
 * Never calls signOut() and never redirects automatically.
 */
export async function handleClientAuthFailure(params: {
  supabase: AuthSessionClient | null;
  route: string;
  reason: string;
  delayMs?: number;
}): Promise<"recovered" | "transient" | "expired"> {
  const { supabase, route, reason, delayMs = 150 } = params;
  if (!supabase) {
    logAuthRedirectDecision({ reason, route, errorCode: "no_client" });
    return "expired";
  }
  const result = await verifyClientSessionAfter401(supabase, delayMs);
  if (result.status === "recovered") {
    return "recovered";
  }
  if (result.status === "transient_error") {
    logAuthRedirectDecision({
      reason: `${reason}_transient`,
      route,
      errorCode: result.errorCode,
    });
    return "transient";
  }
  logAuthRedirectDecision({
    reason: `${reason}_expired`,
    route,
    errorCode: result.errorCode,
  });
  return "expired";
}

export async function verifyClientSessionAfter401(
  supabase: AuthSessionClient,
  delayMs = 150
): Promise<SessionRecoveryResult> {
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }

  try {
    const userRes = await supabase.auth.getUser();
    if (userRes.data.user) {
      return { status: "recovered" };
    }
    if (userRes.error && isTransientAuthError(userRes.error)) {
      return {
        status: "transient_error",
        errorCode: extractAuthErrorCode(userRes.error),
      };
    }
  } catch (err) {
    if (isTransientAuthError(err)) {
      return { status: "transient_error", errorCode: extractAuthErrorCode(err) };
    }
  }

  try {
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.data.session) {
      return { status: "recovered" };
    }
    if (refreshed.error && isTransientAuthError(refreshed.error)) {
      return {
        status: "transient_error",
        errorCode: extractAuthErrorCode(refreshed.error),
      };
    }
    return {
      status: "invalid",
      errorCode: extractAuthErrorCode(refreshed.error ?? "no_session"),
    };
  } catch (err) {
    if (isTransientAuthError(err)) {
      return { status: "transient_error", errorCode: extractAuthErrorCode(err) };
    }
    return { status: "invalid", errorCode: extractAuthErrorCode(err) };
  }
}
