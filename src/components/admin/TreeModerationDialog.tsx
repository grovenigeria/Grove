"use client";

import { useState } from "react";
import { AdminButton, AdminConfirmDialog, StatusChip } from "@/components/admin/ui";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ToastProvider";

export type TreeModerationAction =
  | {
      kind: "freeze";
      treeId: string;
      treeTitle: string;
      nextFrozen: boolean;
    }
  | {
      kind: "ban";
      targetUserId: string;
      treeTitle: string;
      treeSlug?: string;
      nextBanned: boolean;
    }
  | {
      kind: "restore";
      treeId: string;
      treeTitle: string;
    }
  | {
      kind: "reopen_report";
      reportId: string;
      treeTitle: string;
    };

export function getTreeStatusBadge(tree: {
  is_active?: boolean;
  is_frozen?: boolean;
  deleted_at?: string | null;
  users?: { is_banned?: boolean } | null;
}): { label: "Active" | "Frozen" | "Banned" | "Ended"; variant: "success" | "warning" | "danger" | "neutral" } {
  if (tree.users?.is_banned) return { label: "Banned", variant: "danger" };
  if (tree.is_frozen) return { label: "Frozen", variant: "danger" };
  if (tree.deleted_at || tree.is_active === false) return { label: "Ended", variant: "neutral" };
  return { label: "Active", variant: "success" };
}

export function TreeModerationDialog({
  action,
  onClose,
  runAction,
  onOptimisticUpdate,
  onRollback,
}: {
  action: TreeModerationAction | null;
  onClose: () => void;
  runAction: (payload: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  onOptimisticUpdate?: (action: TreeModerationAction) => void;
  onRollback?: (action: TreeModerationAction) => void;
}) {
  const { showToast } = useToast();
  const [reason, setReason] = useState("");
  const [notifyOwner, setNotifyOwner] = useState(true);
  const [busy, setBusy] = useState(false);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [confirmEndOther, setConfirmEndOther] = useState(false);

  // Sync default notifyOwner when action changes
  const defaultNotify =
    action?.kind === "freeze" || action?.kind === "ban" ? true : false;
  const [lastActionKey, setLastActionKey] = useState<string>("");
  const actionKey = action
    ? `${action.kind}:${"treeId" in action ? action.treeId : "reportId" in action ? action.reportId : action.targetUserId}`
    : "";
  if (actionKey && actionKey !== lastActionKey) {
    setLastActionKey(actionKey);
    setNotifyOwner(defaultNotify);
    setReason("");
    setConflictMsg(null);
    setConfirmEndOther(false);
  }

  async function execute(endOtherActive = false) {
    if (!action || reason.trim().length < 3) return;
    setBusy(true);
    setConflictMsg(null);
    onOptimisticUpdate?.(action);

    let payload: Record<string, unknown>;
    if (action.kind === "freeze") {
      payload = {
        action: "toggle_tree_frozen",
        treeId: action.treeId,
        isFrozen: action.nextFrozen,
        reason: reason.trim(),
        notifyOwner,
      };
    } else if (action.kind === "ban") {
      payload = {
        action: "toggle_user_banned",
        targetUserId: action.targetUserId,
        isBanned: action.nextBanned,
        reason: reason.trim(),
        notifyOwner,
        treeTitle: action.treeTitle,
        treeSlug: action.treeSlug,
      };
    } else if (action.kind === "restore") {
      payload = {
        action: "restore_tree",
        treeId: action.treeId,
        reason: reason.trim(),
        endOtherActive,
        notifyOwner,
      };
    } else {
      payload = {
        action: "reopen_report",
        reportId: action.reportId,
        reason: reason.trim(),
      };
    }

    const res = await runAction(payload);
    setBusy(false);

    if (res && res.ok !== false && !res.error) {
      showToast(
        action.kind === "restore"
          ? endOtherActive
            ? "Ended the other tree and restored this one."
            : "Tree restored and live."
          : action.kind === "reopen_report"
            ? "Report reopened."
            : "Moderation status updated.",
        "success"
      );
      onClose();
      return;
    }

    onRollback?.(action);
    const errMsg = (res?.error as string) || "Could not complete action.";
    if (
      action.kind === "restore" &&
      !endOtherActive &&
      errMsg.includes("already has an active tree:")
    ) {
      setConflictMsg(errMsg);
      return;
    }
    showToast(errMsg, "error");
  }

  const title = !action
    ? ""
    : action.kind === "freeze"
      ? action.nextFrozen
        ? `Freeze "${action.treeTitle}"`
        : `Unfreeze "${action.treeTitle}"`
      : action.kind === "ban"
        ? action.nextBanned
          ? `Ban owner of "${action.treeTitle}"`
          : `Unban owner of "${action.treeTitle}"`
        : action.kind === "restore"
          ? `Restore "${action.treeTitle}"`
          : `Reopen report for "${action.treeTitle}"`;

  const destructive =
    (action?.kind === "freeze" && action.nextFrozen) ||
    (action?.kind === "ban" && action.nextBanned);

  return (
    <AdminConfirmDialog
      open={Boolean(action)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={title}
      description="A reason is required and every action is recorded in the admin audit log."
      confirmLabel={
        confirmEndOther
          ? "Confirm: End other & restore"
          : conflictMsg
            ? "Restore"
            : "Confirm"
      }
      destructive={Boolean(destructive || confirmEndOther)}
      loading={busy}
      onConfirm={() => void execute(confirmEndOther)}
    >
      <div className="space-y-3">
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Required reason (min 3 characters)..."
          className="h-11 rounded-[10px] border border-[#E5DDD0] bg-white text-sm shadow-none"
        />

        {action && action.kind !== "reopen_report" && (
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#111]">
            <input
              type="checkbox"
              checked={notifyOwner}
              onChange={(e) => setNotifyOwner(e.target.checked)}
              className="h-4 w-4 accent-[#12372A]"
            />
            <span>Email owner with this reason</span>
          </label>
        )}

        {conflictMsg && (
          <div className="space-y-2.5 rounded-[10px] border border-[#F5C6C6] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
            <p className="font-semibold">{conflictMsg}</p>
            {!confirmEndOther ? (
              <AdminButton
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => setConfirmEndOther(true)}
              >
                End the other tree, then restore this one
              </AdminButton>
            ) : (
              <p className="font-medium">
                Click &ldquo;Confirm: End other &amp; restore&rdquo; below to end the
                other active tree and restore this one atomically.
              </p>
            )}
          </div>
        )}
      </div>
    </AdminConfirmDialog>
  );
}

export function TreeStateChip({
  tree,
}: {
  tree: {
    is_active?: boolean;
    is_frozen?: boolean;
    deleted_at?: string | null;
    users?: { is_banned?: boolean } | null;
  };
}) {
  const badge = getTreeStatusBadge(tree);
  return <StatusChip variant={badge.variant}>{badge.label}</StatusChip>;
}
