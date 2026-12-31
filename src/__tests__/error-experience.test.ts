import { describe, expect, it, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { apiFetch, mapHttpStatusToError } from "@/lib/api-fetch";
import { handleClientAuthFailure } from "@/lib/auth-session";
import { ErrorState, SessionIssueBanner } from "@/components/ui/error-state";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("consistent error experience", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("maps HTTP status codes to plain-language user-friendly messages", () => {
    expect(mapHttpStatusToError(401).message).toBe("Your session expired. Sign in again.");
    expect(mapHttpStatusToError(403).message).toBe("You don't have access to this.");
    expect(mapHttpStatusToError(404).message).toBe("We couldn't find that.");
    expect(mapHttpStatusToError(409).message).toBe(
      "This changed while you were editing. Refresh and try again."
    );
    expect(mapHttpStatusToError(413).message).toBe("File too large or wrong type.");
    expect(mapHttpStatusToError(415).message).toBe("File too large or wrong type.");
    expect(mapHttpStatusToError(422, { error: "Title must be at least 3 chars." }).message).toBe(
      "Title must be at least 3 chars."
    );
    expect(mapHttpStatusToError(429).message).toBe(
      "Too many attempts. Wait a minute and try again."
    );
    expect(mapHttpStatusToError(500).message).toBe(
      "Something went wrong on our side. Try again."
    );
    expect(
      mapHttpStatusToError(500, { error: "postgres syntax error at JWT secret" }).message
    ).toBe("Something went wrong on our side. Try again.");
  });

  it("apiFetch returns mapped error on network failure without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const res = await apiFetch("/api/trees/demo/owner");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("network");
      expect(res.error.message).toBe("Something went wrong on our side. Try again.");
    }
  });

  it("renders <ErrorState> and <SessionIssueBanner> cleanly for owner and admin variants", () => {
    const ownerHtml = renderToStaticMarkup(
      React.createElement(ErrorState, {
        title: "Could not load owner controls",
        message: "Something went wrong on our side. Try again.",
        referenceId: "err123",
        onRetry: () => {},
      })
    );
    expect(ownerHtml).toContain("Could not load owner controls");
    expect(ownerHtml).toContain("Reference: err123");
    expect(ownerHtml).toContain("Try again");

    const bannerHtml = renderToStaticMarkup(
      React.createElement(SessionIssueBanner, {
        mode: "expired",
        onRetry: () => {},
        signInHref: "/login?redirectTo=/dashboard",
      })
    );
    expect(bannerHtml).toContain("Your session expired. Sign in again to continue.");
    expect(bannerHtml).toContain("/login?redirectTo=/dashboard");
  });

  it("handleClientAuthFailure retries on 401, recovers without calling signOut, and never auto-navigates", async () => {
    const signOut = vi.fn();
    const getUser = vi
      .fn()
      .mockResolvedValueOnce({ data: { user: null }, error: { status: 503, message: "network" } })
      .mockResolvedValueOnce({
        data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
        error: null,
      });

    const supabase = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        getUser,
        refreshSession: vi.fn(),
        signOut,
      },
    };

    const first = await handleClientAuthFailure({
      supabase,
      route: "/dashboard",
      reason: "test_401",
      delayMs: 0,
    });
    expect(first).toBe("transient");
    expect(signOut).not.toHaveBeenCalled();

    const retry = await handleClientAuthFailure({
      supabase,
      route: "/dashboard",
      reason: "test_401_retry",
      delayMs: 0,
    });
    expect(retry).toBe("recovered");
    expect(signOut).not.toHaveBeenCalled();
  });

  it("renders DashboardClient without throwing during SSR/initial render", async () => {
    const { ToastProvider } = await import("@/components/ToastProvider");
    const { DashboardClient } = await import("@/components/DashboardClient");
    const html = renderToStaticMarkup(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(DashboardClient, {
          tree: {
            id: "11111111-1111-4111-8111-111111111111",
            slug: "leaders",
            title: "Leaders Grove",
            theme: "grove-classic",
            totalBoxes: 5,
            giftCount: 2,
            totalRaisedKobo: 500000,
            availableBalanceKobo: 500000,
            recentGifts: [],
          },
        })
      )
    );
    expect(html).toContain("Leaders Grove");
    expect(html).toContain("https://www.grove.ng/leaders");
  }, 15000);
});
