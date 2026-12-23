export interface RecentAuthResult {
  ok: boolean;
  ageSec: number | null;
  limitSec: number;
  source: "amr" | "last_sign_in_at" | "iat" | "session_created" | "none";
  reason: "within_limit" | "expired" | "no_timestamp";
  diagnostics: {
    hasAccessToken: boolean;
    hasAmr: boolean;
    hasLastSignInAt: boolean;
    hasIat: boolean;
    hasSessionIssued: boolean;
  };
}

function decodeJwtPayload(token: string | null | undefined): Record<string, unknown> | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, "=");
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function toMs(ts: number): number {
  return ts > 1e12 ? ts : ts * 1000;
}

/**
 * Evaluates whether the user has authenticated recently enough for sensitive actions.
 * - When JWT `amr` is present, uses max(`amr.timestamp`, `user.last_sign_in_at`) so token
 *   refreshes on stale sessions cannot bypass re-auth.
 * - When `amr` is absent (e.g. certain OTP/SSR flows), falls back to the freshest of
 *   `user.last_sign_in_at`, JWT `iat`, and `session` creation (`expires_at - expires_in`).
 */
export function checkRecentAuth(params: {
  user: { last_sign_in_at?: string | null };
  accessToken?: string | null;
  session?: {
    access_token?: string | null;
    expires_at?: number | null;
    expires_in?: number | null;
  } | null;
  maxAgeMs: number;
  nowMs?: number;
}): RecentAuthResult {
  const nowMs = params.nowMs ?? Date.now();
  const limitSec = Math.round(params.maxAgeMs / 1000);
  const token = params.accessToken ?? params.session?.access_token ?? null;

  const parsedLastSignIn = params.user.last_sign_in_at
    ? Date.parse(params.user.last_sign_in_at)
    : 0;
  const lastSignInMs = Number.isFinite(parsedLastSignIn) && parsedLastSignIn > 0 ? parsedLastSignIn : 0;

  const payload = decodeJwtPayload(token);
  let amrMaxMs = 0;
  if (Array.isArray(payload?.amr)) {
    for (const entry of payload.amr) {
      if (
        entry &&
        typeof entry === "object" &&
        typeof (entry as { timestamp?: unknown }).timestamp === "number" &&
        Number.isFinite((entry as { timestamp: number }).timestamp)
      ) {
        const tsMs = toMs((entry as { timestamp: number }).timestamp);
        if (tsMs > amrMaxMs) amrMaxMs = tsMs;
      }
    }
  }

  const iatMs =
    typeof payload?.iat === "number" && Number.isFinite(payload.iat) && payload.iat > 0
      ? toMs(payload.iat)
      : 0;

  const expiresAt = params.session?.expires_at;
  const expiresIn = params.session?.expires_in;
  const sessionIssuedMs =
    typeof expiresAt === "number" &&
    Number.isFinite(expiresAt) &&
    typeof expiresIn === "number" &&
    Number.isFinite(expiresIn) &&
    expiresAt > expiresIn
      ? (expiresAt - expiresIn) * 1000
      : 0;

  const diagnostics = {
    hasAccessToken: Boolean(token),
    hasAmr: amrMaxMs > 0,
    hasLastSignInAt: lastSignInMs > 0,
    hasIat: iatMs > 0,
    hasSessionIssued: sessionIssuedMs > 0,
  };

  let authMs = 0;
  let source: RecentAuthResult["source"] = "none";

  if (amrMaxMs > 0) {
    if (amrMaxMs >= lastSignInMs) {
      authMs = amrMaxMs;
      source = "amr";
    } else {
      authMs = lastSignInMs;
      source = "last_sign_in_at";
    }
  } else {
    // No `amr` claim available: pick the freshest among last_sign_in_at, iat, and session creation
    const candidates: Array<{ ms: number; src: RecentAuthResult["source"] }> = [
      { ms: lastSignInMs, src: "last_sign_in_at" },
      { ms: iatMs, src: "iat" },
      { ms: sessionIssuedMs, src: "session_created" },
    ];
    for (const c of candidates) {
      if (c.ms > authMs) {
        authMs = c.ms;
        source = c.src;
      }
    }
  }

  if (authMs <= 0) {
    return {
      ok: false,
      ageSec: null,
      limitSec,
      source: "none",
      reason: "no_timestamp",
      diagnostics,
    };
  }

  const ageMs = Math.max(0, nowMs - authMs);
  const ageSec = Math.round(ageMs / 1000);
  const ok = ageMs <= params.maxAgeMs;

  return {
    ok,
    ageSec,
    limitSec,
    source,
    reason: ok ? "within_limit" : "expired",
    diagnostics,
  };
}
