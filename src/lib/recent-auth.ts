export interface RecentAuthResult {
  ok: boolean;
  ageSec: number | null;
  limitSec: number;
  source: "amr" | "last_sign_in_at" | "iat" | "none";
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

/**
 * Evaluates whether the user has authenticated recently enough for sensitive actions.
 * Checks JWT `amr` timestamps (updated on OTP-code and password logins even when
 * `user.last_sign_in_at` lags) and `user.last_sign_in_at`, falling back to `iat` only
 * when neither `amr` nor `last_sign_in_at` is present.
 */
export function checkRecentAuth(params: {
  user: { last_sign_in_at?: string | null };
  accessToken?: string | null;
  maxAgeMs: number;
  nowMs?: number;
}): RecentAuthResult {
  const nowMs = params.nowMs ?? Date.now();
  const limitSec = Math.round(params.maxAgeMs / 1000);

  const parsedLastSignIn = params.user.last_sign_in_at
    ? Date.parse(params.user.last_sign_in_at)
    : 0;
  const lastSignInMs = Number.isFinite(parsedLastSignIn) ? parsedLastSignIn : 0;

  const payload = decodeJwtPayload(params.accessToken);
  let amrMaxMs = 0;
  if (Array.isArray(payload?.amr)) {
    for (const entry of payload.amr) {
      if (
        entry &&
        typeof entry === "object" &&
        typeof (entry as { timestamp?: unknown }).timestamp === "number" &&
        Number.isFinite((entry as { timestamp: number }).timestamp)
      ) {
        const tsMs = (entry as { timestamp: number }).timestamp * 1000;
        if (tsMs > amrMaxMs) amrMaxMs = tsMs;
      }
    }
  }

  const iatMs =
    typeof payload?.iat === "number" && Number.isFinite(payload.iat)
      ? payload.iat * 1000
      : 0;

  let authMs = 0;
  let source: RecentAuthResult["source"] = "none";

  if (amrMaxMs >= lastSignInMs && amrMaxMs > 0) {
    authMs = amrMaxMs;
    source = "amr";
  } else if (lastSignInMs > 0) {
    authMs = lastSignInMs;
    source = "last_sign_in_at";
  } else if (iatMs > 0) {
    authMs = iatMs;
    source = "iat";
  }

  if (authMs <= 0) {
    return { ok: false, ageSec: null, limitSec, source: "none" };
  }

  const ageMs = Math.max(0, nowMs - authMs);
  const ageSec = Math.round(ageMs / 1000);
  return {
    ok: ageMs <= params.maxAgeMs,
    ageSec,
    limitSec,
    source,
  };
}
