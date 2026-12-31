import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockLogAuditEvent, mockSendTreeModerationEmail } = vi.hoisted(() => ({
  mockLogAuditEvent: vi.fn().mockResolvedValue(undefined),
  mockSendTreeModerationEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/logger", () => ({
  logAuditEvent: mockLogAuditEvent,
  logStructured: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendTreeModerationEmail: mockSendTreeModerationEmail,
  sendPayoutPaidEmail: vi.fn(),
  sendPayoutRejectedEmail: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import {
  restoreTreeAsAdmin,
  setTreeFrozenAsAdmin,
  setUserBannedAsAdmin,
} from "@/lib/admin-tree-moderation";

const actor = {
  userId: "11111111-1111-4111-8111-111111111111",
  email: "admin@grove.ng",
  role: "admin" as const,
  ip: "127.0.0.1",
};

function makeAdminMock(options: {
  treeRow?: Record<string, unknown> | null;
  rpcResult?: Record<string, unknown>;
  userRow?: Record<string, unknown> | null;
}) {
  return {
    from: vi.fn((table: string) => {
      if (table === "trees") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: options.treeRow ?? null }),
              limit: vi.fn().mockResolvedValue({
                data: options.treeRow ? [options.treeRow] : [],
              }),
            }),
          }),
          update: () => ({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        };
      }
      if (table === "users" || table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: options.userRow ?? null }),
            }),
          }),
          update: () => ({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        };
      }
      return {};
    }),
    rpc: vi.fn().mockResolvedValue({ data: options.rpcResult ?? { ok: true }, error: null }),
  };
}

describe("admin tree revival, moderation & audit logging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("restores an ended tree with no conflict and writes an audit log", async () => {
    const admin = makeAdminMock({
      treeRow: {
        id: "22222222-2222-4222-8222-222222222222",
        slug: "amaka",
        title: "Amaka's Grove",
        owner_id: "33333333-3333-4333-8333-333333333333",
        is_active: false,
        is_frozen: false,
        deleted_at: "2026-12-01T00:00:00Z",
        users: { email: "amaka@example.com" },
      },
      rpcResult: {
        ok: true,
        restored_tree_id: "22222222-2222-4222-8222-222222222222",
        slug: "amaka",
        title: "Amaka's Grove",
      },
    });

    const res = await restoreTreeAsAdmin({
      admin,
      actor,
      treeId: "22222222-2222-4222-8222-222222222222",
      reason: "Owner requested restoration",
      notifyOwner: false,
    });

    expect(res).toEqual({
      ok: true,
      slug: "amaka",
      title: "Amaka's Grove",
      endedOtherTitle: null,
    });
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: actor.userId,
        action: "tree_restored",
        targetType: "tree",
        targetId: "22222222-2222-4222-8222-222222222222",
      })
    );
    expect(mockSendTreeModerationEmail).not.toHaveBeenCalled();
  });

  it("blocks restore with 409 naming the active conflict tree unless endOtherActive=true", async () => {
    const admin = makeAdminMock({
      treeRow: {
        id: "22222222-2222-4222-8222-222222222222",
        slug: "amaka",
        title: "Old Grove",
        owner_id: "33333333-3333-4333-8333-333333333333",
        is_active: false,
        is_frozen: false,
        deleted_at: "2026-12-01T00:00:00Z",
        users: { email: "amaka@example.com" },
      },
      rpcResult: {
        ok: false,
        conflict: true,
        conflict_tree_id: "44444444-4444-4444-8444-444444444444",
        conflict_tree_title: "Amaka Live Fundraiser",
        conflict_tree_slug: "amaka-live",
      },
    });

    const res = await restoreTreeAsAdmin({
      admin,
      actor,
      treeId: "22222222-2222-4222-8222-222222222222",
      reason: "Restore old tree",
      endOtherActive: false,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(409);
      expect(res.error).toContain("Amaka Live Fundraiser");
      expect(res.conflictTreeId).toBe("44444444-4444-4444-8444-444444444444");
    }
  });

  it("unfreezes a tree and unbans an owner while writing audit logs and optional emails", async () => {
    const admin = makeAdminMock({
      treeRow: {
        id: "22222222-2222-4222-8222-222222222222",
        slug: "amaka",
        title: "Amaka's Grove",
        is_frozen: true,
        users: { email: "amaka@example.com" },
      },
      userRow: {
        id: "33333333-3333-4333-8333-333333333333",
        email: "amaka@example.com",
        is_banned: true,
      },
    });

    const unfreeze = await setTreeFrozenAsAdmin({
      admin,
      actor,
      treeId: "22222222-2222-4222-8222-222222222222",
      isFrozen: false,
      reason: "Verified identity",
      notifyOwner: true,
    });
    expect(unfreeze).toEqual({ ok: true });
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "tree_unfrozen" })
    );
    expect(mockSendTreeModerationEmail).toHaveBeenCalledWith(
      expect.objectContaining({ event: "unfrozen", ownerEmail: "amaka@example.com" })
    );

    const unban = await setUserBannedAsAdmin({
      admin,
      actor,
      targetUserId: "33333333-3333-4333-8333-333333333333",
      isBanned: false,
      reason: "Appeal approved",
      notifyOwner: false,
    });
    expect(unban).toEqual({ ok: true });
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user_unbanned" })
    );
  });

  it("blocks non-admin access on PATCH /api/admin with 404", async () => {
    vi.doMock("@/lib/admin-auth", () => ({
      getVerifiedAdmin: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/lib/csrf", () => ({
      verifySameOrigin: vi.fn().mockReturnValue(true),
    }));

    const { PATCH } = await import("@/app/api/admin/route");
    const req = new NextRequest("http://localhost:3000/api/admin", {
      method: "PATCH",
      body: JSON.stringify({
        action: "restore_tree",
        treeId: "22222222-2222-4222-8222-222222222222",
        reason: "Attempted bypass",
      }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(404);
  });
});
