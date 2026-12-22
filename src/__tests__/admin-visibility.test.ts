import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockGetAAL = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
      mfa: { getAuthenticatorAssuranceLevel: mockGetAAL },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
    }),
  })),
}));

const mockAdminMaybeSingle = vi.fn<
  () => Promise<{ data: { role: string; is_banned: boolean } | null; error: unknown }>
>(() => Promise.resolve({ data: null, error: null }));

const mockAdminFrom = vi.fn(() => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.is = () => chain;
  chain.eq = () => chain;
  chain.ilike = () => chain;
  chain.gte = () => chain;
  chain.lt = () => chain;
  chain.order = () => chain;
  chain.limit = () => Promise.resolve({ data: [], error: null });
  chain.insert = () => Promise.resolve({ data: null, error: null });
  chain.maybeSingle = mockAdminMaybeSingle;
  return chain;
});

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: mockAdminFrom,
  })),
}));

vi.mock("@/lib/logger", () => ({
  hashIp: (ip: string) => ip,
  logStructured: vi.fn(),
  logSecurityEvent: vi.fn(),
  logAuditEvent: vi.fn(),
}));

import { getVerifiedAdmin } from "@/lib/admin-auth";
import { GET as adminGet } from "@/app/api/admin/route";
import { GET as meGet } from "@/app/api/auth/me/route";

describe("Admin visibility & access control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAAL.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" } });
  });

  it("returns null and 404 for logged-out users", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    expect(await getVerifiedAdmin()).toBeNull();

    const res = await adminGet(new NextRequest("http://localhost:3000/api/admin"));
    expect(res.status).toBe(404);

    const me = await (await meGet()).json();
    expect(me.isAdmin).toBe(false);
    expect(me.adminHref).toBeUndefined();
  });

  it("returns null and 404 for normal users (profiles.role = user)", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u-1",
          email: "user@example.com",
          email_confirmed_at: "2026-12-01T00:00:00Z",
          last_sign_in_at: new Date().toISOString(),
        },
      },
    });
    mockMaybeSingle.mockResolvedValue({ data: { role: "user", is_banned: false } });

    expect(await getVerifiedAdmin()).toBeNull();
    const res = await adminGet(new NextRequest("http://localhost:3000/api/admin"));
    expect(res.status).toBe(404);

    const me = await (await meGet()).json();
    expect(me.isAdmin).toBe(false);
    expect(me.adminHref).toBeUndefined();
  });

  it("returns null and 404 for banned admins", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u-2",
          email: "banned-admin@example.com",
          email_confirmed_at: "2026-12-01T00:00:00Z",
          last_sign_in_at: new Date().toISOString(),
        },
      },
    });
    mockMaybeSingle.mockResolvedValue({ data: { role: "admin", is_banned: true } });

    expect(await getVerifiedAdmin()).toBeNull();
    const res = await adminGet(new NextRequest("http://localhost:3000/api/admin"));
    expect(res.status).toBe(404);
  });

  it("returns 200 and adminHref for verified confirmed admins", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u-admin",
          email: "admin@grove.gifts",
          email_confirmed_at: "2026-12-01T00:00:00Z",
          last_sign_in_at: new Date().toISOString(),
        },
      },
    });
    mockMaybeSingle.mockResolvedValue({ data: { role: "admin", is_banned: false } });

    const ctx = await getVerifiedAdmin();
    expect(ctx?.role).toBe("admin");

    const res = await adminGet(new NextRequest("http://localhost:3000/api/admin"));
    expect(res.status).toBe(200);

    const meRes = await meGet();
    expect(meRes.headers.get("cache-control")).toContain("no-store");
    const me = await meRes.json();
    expect(me.isAdmin).toBe(true);
    expect(me.adminHref).toBe("/admin");
  });

  it("falls back to service-role profiles lookup by verified id/email when user RLS blocks profiles", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u-grove-admin",
          email: "grovenigeria@gmail.com",
          email_confirmed_at: "2026-12-01T00:00:00Z",
          last_sign_in_at: new Date().toISOString(),
        },
      },
    });
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied for table profiles" },
    });
    mockAdminMaybeSingle.mockResolvedValue({
      data: { role: "admin", is_banned: false },
      error: null,
    });

    const ctx = await getVerifiedAdmin();
    expect(ctx?.email).toBe("grovenigeria@gmail.com");
    expect(ctx?.role).toBe("admin");

    const me = await (await meGet()).json();
    expect(me.isAdmin).toBe(true);
    expect(me.adminHref).toBe("/admin");
  });
});
