import { describe, expect, it, vi } from "vitest";
import {
  isTransientAuthError,
  verifyClientSessionAfter401,
  type AuthSessionClient,
} from "@/lib/auth-session";

describe("auth session recovery & transient error handling", () => {
  it("classifies network/5xx/retryable errors as transient and invalid_grant/missing session as non-transient", () => {
    expect(isTransientAuthError(new TypeError("Failed to fetch"))).toBe(true);
    expect(
      isTransientAuthError({ name: "AuthRetryableFetchError", status: 0, message: "network" })
    ).toBe(true);
    expect(isTransientAuthError({ status: 503, message: "Service unavailable" })).toBe(true);
    expect(isTransientAuthError({ code: "refresh_token_not_found", status: 400 })).toBe(false);
    expect(isTransientAuthError({ code: "invalid_grant", status: 400 })).toBe(false);
    expect(isTransientAuthError({ name: "AuthSessionMissingError", status: 400 })).toBe(false);
  });

  it("recovers without signing out when getUser succeeds after a concurrent refresh 401", async () => {
    const mockClient: AuthSessionClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "new" } } }),
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
          error: null,
        }),
        refreshSession: vi.fn(),
      },
    };

    const res = await verifyClientSessionAfter401(mockClient, 0);
    expect(res).toEqual({ status: "recovered" });
    expect(mockClient.auth.refreshSession).not.toHaveBeenCalled();
  });

  it("does NOT mark session invalid on a transient auth error", async () => {
    const mockClient: AuthSessionClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { name: "AuthRetryableFetchError", status: 503, message: "fetch failed" },
        }),
        refreshSession: vi.fn(),
      },
    };

    const res = await verifyClientSessionAfter401(mockClient, 0);
    expect(res.status).toBe("transient_error");
  });

  it("marks session invalid only when refreshSession fails with a confirmed non-transient error", async () => {
    const mockClient: AuthSessionClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { name: "AuthSessionMissingError", status: 400 },
        }),
        refreshSession: vi.fn().mockResolvedValue({
          data: { session: null },
          error: { code: "refresh_token_already_used", status: 400 },
        }),
      },
    };

    const res = await verifyClientSessionAfter401(mockClient, 0);
    expect(res).toEqual({ status: "invalid", errorCode: "refresh_token_already_used" });
  });
});
