import { revalidatePath } from "next/cache";
import { logAuditEvent } from "@/lib/logger";
import { sendTreeModerationEmail } from "@/lib/email";

export interface AdminActor {
  userId: string;
  email: string;
  role: "admin";
  ip: string;
}

export type TreeLifecycleState = "Active" | "Frozen" | "Banned" | "Ended";

export function getTreeLifecycleState(tree: {
  is_active?: boolean;
  is_frozen?: boolean;
  deleted_at?: string | null;
  users?: { is_banned?: boolean } | null;
}): TreeLifecycleState {
  if (tree.users?.is_banned) return "Banned";
  if (tree.is_frozen) return "Frozen";
  if (tree.deleted_at || tree.is_active === false) return "Ended";
  return "Active";
}

export function revalidateTreePublicPaths(slug?: string | null) {
  try {
    if (slug) {
      revalidatePath(`/${slug}`);
      revalidatePath(`/${slug}/opengraph-image`);
      revalidatePath(`/badge/${slug}`);
      revalidatePath(`/badge/${slug}.svg`);
    }
    revalidatePath("/");
    revalidatePath("/leaderboard");
  } catch {
    // Safe no-op outside Next.js request lifecycle (e.g., unit tests)
  }
}

export async function restoreTreeAsAdmin(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any;
  actor: AdminActor;
  treeId: string;
  reason: string;
  endOtherActive?: boolean;
  notifyOwner?: boolean;
}): Promise<
  | { ok: true; slug: string; title: string; endedOtherTitle?: string | null }
  | {
      ok: false;
      status: number;
      error: string;
      conflictTreeId?: string;
      conflictTreeTitle?: string;
      conflictTreeSlug?: string;
    }
> {
  const { admin, actor, treeId, reason, endOtherActive = false, notifyOwner = false } = params;

  const { data: beforeTree } = await admin
    .from("trees")
    .select("id, slug, title, owner_id, is_active, is_frozen, deleted_at, users(email)")
    .eq("id", treeId)
    .maybeSingle();

  if (!beforeTree) {
    return { ok: false, status: 404, error: "Tree not found." };
  }

  const { data: rpcData, error: rpcErr } = await admin.rpc("admin_restore_ended_tree", {
    p_tree_id: treeId,
    p_end_other: endOtherActive,
  });

  if (rpcErr) {
    return { ok: false, status: 500, error: rpcErr.message || "Could not restore tree." };
  }

  const rpc = (rpcData ?? {}) as {
    ok?: boolean;
    error?: string;
    conflict?: boolean;
    conflict_tree_id?: string;
    conflict_tree_title?: string;
    conflict_tree_slug?: string;
    slug?: string;
    title?: string;
    ended_tree_id?: string | null;
    ended_tree_title?: string | null;
  };

  if (!rpc.ok && rpc.conflict) {
    const conflictTitle = rpc.conflict_tree_title || "another tree";
    return {
      ok: false,
      status: 409,
      error: `This user already has an active tree: ${conflictTitle}. End it first or restore later.`,
      conflictTreeId: rpc.conflict_tree_id,
      conflictTreeTitle: conflictTitle,
      conflictTreeSlug: rpc.conflict_tree_slug,
    };
  }

  if (!rpc.ok) {
    return { ok: false, status: 400, error: rpc.error || "Could not restore tree." };
  }

  const nowIso = new Date().toISOString();
  await logAuditEvent({
    actorId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "tree_restored",
    targetType: "tree",
    targetId: treeId,
    ip: actor.ip,
    metadata: {
      reason: reason.trim(),
      timestamp: nowIso,
      before: {
        is_active: beforeTree.is_active,
        deleted_at: beforeTree.deleted_at,
      },
      after: {
        is_active: true,
        deleted_at: null,
        ended_other_tree_id: rpc.ended_tree_id ?? null,
      },
    },
  });

  revalidateTreePublicPaths(beforeTree.slug);
  if (rpc.conflict_tree_slug) {
    revalidateTreePublicPaths(rpc.conflict_tree_slug);
  }

  const ownerEmail = Array.isArray(beforeTree.users)
    ? beforeTree.users[0]?.email
    : (beforeTree.users as { email?: string } | null)?.email;

  if (notifyOwner && ownerEmail) {
    await sendTreeModerationEmail({
      ownerEmail,
      treeTitle: beforeTree.title,
      treeSlug: beforeTree.slug,
      event: "restored",
      reason: reason.trim(),
    });
  }

  return {
    ok: true,
    slug: beforeTree.slug,
    title: beforeTree.title,
    endedOtherTitle: rpc.ended_tree_title ?? null,
  };
}

export async function setTreeFrozenAsAdmin(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any;
  actor: AdminActor;
  treeId: string;
  isFrozen: boolean;
  reason: string;
  notifyOwner?: boolean;
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { admin, actor, treeId, isFrozen, reason, notifyOwner = true } = params;

  const { data: beforeTree } = await admin
    .from("trees")
    .select("id, slug, title, is_frozen, users(email)")
    .eq("id", treeId)
    .maybeSingle();

  if (!beforeTree) {
    return { ok: false, status: 404, error: "Tree not found." };
  }

  const { error: updErr } = await admin
    .from("trees")
    .update({ is_frozen: isFrozen })
    .eq("id", treeId);

  if (updErr) {
    return { ok: false, status: 500, error: "Could not update tree status." };
  }

  const nowIso = new Date().toISOString();
  await logAuditEvent({
    actorId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isFrozen ? "tree_frozen" : "tree_unfrozen",
    targetType: "tree",
    targetId: treeId,
    ip: actor.ip,
    metadata: {
      reason: reason.trim(),
      timestamp: nowIso,
      before: { is_frozen: beforeTree.is_frozen },
      after: { is_frozen: isFrozen },
    },
  });

  revalidateTreePublicPaths(beforeTree.slug);

  const ownerEmail = Array.isArray(beforeTree.users)
    ? beforeTree.users[0]?.email
    : (beforeTree.users as { email?: string } | null)?.email;

  if (notifyOwner && ownerEmail) {
    await sendTreeModerationEmail({
      ownerEmail,
      treeTitle: beforeTree.title,
      treeSlug: beforeTree.slug,
      event: isFrozen ? "frozen" : "unfrozen",
      reason: reason.trim(),
    });
  }

  return { ok: true };
}

export async function setUserBannedAsAdmin(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any;
  actor: AdminActor;
  targetUserId: string;
  isBanned: boolean;
  reason: string;
  notifyOwner?: boolean;
  treeTitle?: string;
  treeSlug?: string;
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { admin, actor, targetUserId, isBanned, reason, notifyOwner = true } = params;

  const { data: beforeUser } = await admin
    .from("users")
    .select("id, email, is_banned")
    .eq("id", targetUserId)
    .maybeSingle();

  if (!beforeUser) {
    return { ok: false, status: 404, error: "User not found." };
  }

  const { error: updErr } = await admin
    .from("users")
    .update({ is_banned: isBanned })
    .eq("id", targetUserId);

  if (updErr) {
    return { ok: false, status: 500, error: "Could not update account status." };
  }

  // Keep profiles.is_banned in sync if a profile row exists
  await admin
    .from("profiles")
    .update({ is_banned: isBanned })
    .eq("id", targetUserId);

  const { data: userTrees } = await admin
    .from("trees")
    .select("slug, title")
    .eq("owner_id", targetUserId)
    .limit(5);

  for (const t of userTrees ?? []) {
    revalidateTreePublicPaths(t.slug);
  }

  const nowIso = new Date().toISOString();
  await logAuditEvent({
    actorId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isBanned ? "user_banned" : "user_unbanned",
    targetType: "user",
    targetId: targetUserId,
    ip: actor.ip,
    metadata: {
      reason: reason.trim(),
      timestamp: nowIso,
      before: { is_banned: beforeUser.is_banned },
      after: { is_banned: isBanned },
    },
  });

  if (notifyOwner && beforeUser.email) {
    const firstTree = userTrees?.[0];
    await sendTreeModerationEmail({
      ownerEmail: beforeUser.email,
      treeTitle: params.treeTitle || firstTree?.title || "Your Grove",
      treeSlug: params.treeSlug || firstTree?.slug || "",
      event: isBanned ? "banned" : "unbanned",
      reason: reason.trim(),
    });
  }

  return { ok: true };
}
