import { afterEach, describe, expect, it } from "vitest";
import { checkRecentAuth } from "@/lib/recent-auth";
import { getRecentAuthMaxAgeMs } from "@/lib/env";

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("recent-auth session freshness", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("passes for a fresh password login via last_sign_in_at", () => {
    const nowMs = 1_750_000_000_000;
    const res = checkRecentAuth({
      user: { last_sign_in_at: new Date(nowMs - 2 * 60 * 1000).toISOString() },
      maxAgeMs: 15 * 60 * 1000,
      nowMs,
    });
    expect(res.ok).toBe(true);
    expect(res.source).toBe("last_sign_in_at");
    expect(res.ageSec).toBe(120);
    expect(res.limitSec).toBe(900);
  });

  it("passes for a fresh OTP-code login via JWT amr even when last_sign_in_at is stale", () => {
    const nowMs = 1_750_000_000_000;
    const nowSec = Math.floor(nowMs / 1000);
    const token = makeJwt({
      iat: nowSec - 30,
      amr: [{ method: "otp", timestamp: nowSec - 30 }],
    });

    const res = checkRecentAuth({
      user: { last_sign_in_at: new Date(nowMs - 48 * 3600 * 1000).toISOString() },
      accessToken: token,
      maxAgeMs: 15 * 60 * 1000,
      nowMs,
    });
    expect(res.ok).toBe(true);
    expect(res.source).toBe("amr");
    expect(res.ageSec).toBe(30);
  });

  it("blocks stale sessions even if JWT iat was recently refreshed", () => {
    const nowMs = 1_750_000_000_000;
    const nowSec = Math.floor(nowMs / 1000);
    const token = makeJwt({
      iat: nowSec - 20, // token refreshed 20s ago
      amr: [{ method: "password", timestamp: nowSec - 20 * 60 }], // authenticated 20m ago
    });

    const res = checkRecentAuth({
      user: { last_sign_in_at: new Date(nowMs - 20 * 60 * 1000).toISOString() },
      accessToken: token,
      maxAgeMs: 15 * 60 * 1000,
      nowMs,
    });
    expect(res.ok).toBe(false);
    expect(res.ageSec).toBe(1200);
    expect(res.limitSec).toBe(900);
  });

  it("blocks when no auth timestamp exists and respects RECENT_AUTH_MAX_AGE_MINUTES", () => {
    const res = checkRecentAuth({
      user: { last_sign_in_at: null },
      accessToken: null,
      maxAgeMs: 15 * 60 * 1000,
    });
    expect(res.ok).toBe(false);
    expect(res.source).toBe("none");

    process.env.RECENT_AUTH_MAX_AGE_MINUTES = "30";
    expect(getRecentAuthMaxAgeMs()).toBe(30 * 60 * 1000);
  });
});
