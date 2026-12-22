"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useAdminData, type AdminDataset } from "@/components/admin/AdminShell";
import { DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SheetContent,
} from "@/components/ui/dialog";
import { formatNaira } from "@/lib/security";

type TreeRow = AdminDataset["trees"][number];
type UserRow = AdminDataset["users"][number];

type ModerationTarget =
  | { kind: "tree"; row: TreeRow; nextFrozen: boolean }
  | { kind: "user"; row: UserRow; nextBanned: boolean };

export default function AdminUsersPage() {
  const { data, runAction } = useAdminData();
  const [tab, setTab] = useState<"trees" | "users">("trees");
  const [drawerTree, setDrawerTree] = useState<TreeRow | null>(null);
  const [drawerUser, setDrawerUser] = useState<UserRow | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ModerationTarget | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const treeHistory = useMemo(() => {
    if (!data || !drawerTree) return { gifts: [], reports: [] };
    return {
      gifts: data.gifts.filter((g) => g.tree_id === drawerTree.id).slice(0, 10),
      reports: data.reports.filter((r) => r.tree_id === drawerTree.id),
    };
  }, [data, drawerTree]);

  const userHistory = useMemo(() => {
    if (!data || !drawerUser) return { payouts: [] };
    return {
      payouts: data.payouts.filter((p) => p.owner_id === drawerUser.id).slice(0, 10),
    };
  }, [data, drawerUser]);

  async function handleConfirmModeration() {
    if (!confirmTarget || reason.trim().length < 3) return;
    setBusy(true);
    if (confirmTarget.kind === "tree") {
      await runAction({
        action: "toggle_tree_frozen",
        treeId: confirmTarget.row.id,
        isFrozen: confirmTarget.nextFrozen,
        reason: reason.trim(),
      });
    } else {
      await runAction({
        action: "toggle_user_banned",
        targetUserId: confirmTarget.row.id,
        isBanned: confirmTarget.nextBanned,
        reason: reason.trim(),
      });
    }
    setBusy(false);
    setConfirmTarget(null);
    setReason("");
  }

  const treeColumns: ColumnDef<TreeRow>[] = [
    {
      accessorKey: "title",
      header: "Tree",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDrawerTree(row.original)}
          className="text-left font-bold underline hover:text-[#12372A] cursor-pointer"
        >
          {row.original.title}
        </button>
      ),
    },
    {
      accessorKey: "slug",
      header: "Link",
      cell: ({ row }) => (
        <span className="text-xs font-semibold text-[#111]/75">
          grove.ng/{row.original.slug}
        </span>
      ),
    },
    {
      id: "owner",
      header: "Owner",
      accessorFn: (r) => r.users?.email ?? "",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.users?.email ?? "—"}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const t = row.original;
        if (t.is_frozen) return <Badge variant="danger">Frozen</Badge>;
        if (!t.is_active) return <Badge variant="warning">Inactive</Badge>;
        return <Badge variant="success">Active</Badge>;
      },
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const t = row.original;
        return (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDrawerTree(t)}
            >
              Details
            </Button>
            <Button
              type="button"
              size="sm"
              variant={t.is_frozen ? "secondary" : "destructive"}
              onClick={() => {
                setConfirmTarget({ kind: "tree", row: t, nextFrozen: !t.is_frozen });
                setReason("");
              }}
            >
              {t.is_frozen ? "Restore" : "Freeze"}
            </Button>
          </div>
        );
      },
    },
  ];

  const userColumns: ColumnDef<UserRow>[] = [
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDrawerUser(row.original)}
          className="text-left font-bold underline hover:text-[#12372A] cursor-pointer"
        >
          {row.original.email}
        </button>
      ),
    },
    {
      accessorKey: "display_name",
      header: "Name",
      cell: ({ row }) => <span>{row.original.display_name || "—"}</span>,
    },
    {
      accessorKey: "bank_name",
      header: "Bank",
      cell: ({ row }) => <span>{row.original.bank_name || "—"}</span>,
    },
    {
      accessorKey: "is_banned",
      header: "Status",
      cell: ({ row }) =>
        row.original.is_banned ? (
          <Badge variant="danger">Banned</Badge>
        ) : (
          <Badge variant="success">Active</Badge>
        ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDrawerUser(u)}
            >
              Details
            </Button>
            <Button
              type="button"
              size="sm"
              variant={u.is_banned ? "secondary" : "destructive"}
              onClick={() => {
                setConfirmTarget({ kind: "user", row: u, nextBanned: !u.is_banned });
                setReason("");
              }}
            >
              {u.is_banned ? "Restore" : "Ban"}
            </Button>
          </div>
        );
      },
    },
  ];

  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#12372A]">Users & Trees</h1>
          <p className="text-xs font-medium text-[#111]/65">
            Inspect account history, freeze trees, or ban/restore accounts.
          </p>
        </div>

        <div className="inline-flex rounded-[12px] border-[2px] border-[#111] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setTab("trees")}
            className={`rounded-[8px] px-3 py-1.5 text-xs font-bold cursor-pointer ${
              tab === "trees" ? "bg-[#7BD389] text-[#111]" : "text-[#111]/70"
            }`}
          >
            Trees ({data.trees.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`rounded-[8px] px-3 py-1.5 text-xs font-bold cursor-pointer ${
              tab === "users" ? "bg-[#7BD389] text-[#111]" : "text-[#111]/70"
            }`}
          >
            Users ({data.users.length})
          </button>
        </div>
      </div>

      {tab === "trees" ? (
        <DataTable
          columns={treeColumns}
          data={data.trees}
          searchPlaceholder="Search trees by title, slug, or owner..."
          emptyMessage="No trees found."
        />
      ) : (
        <DataTable
          columns={userColumns}
          data={data.users}
          searchPlaceholder="Search users by email or name..."
          emptyMessage="No users found."
        />
      )}

      {/* Detail Drawer */}
      <Dialog
        open={Boolean(drawerTree || drawerUser)}
        onOpenChange={(o) => {
          if (!o) {
            setDrawerTree(null);
            setDrawerUser(null);
          }
        }}
      >
        <SheetContent side="right">
          {drawerTree && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>{drawerTree.title}</DialogTitle>
                <DialogDescription>
                  grove.ng/{drawerTree.slug} · {drawerTree.users?.email ?? "Unknown owner"}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap gap-2">
                <Badge variant={drawerTree.is_frozen ? "danger" : "success"}>
                  {drawerTree.is_frozen ? "Frozen" : "Active"}
                </Badge>
                <Badge variant="info">{drawerTree.purpose}</Badge>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase text-[#111]/70">
                  Recent Gifts ({treeHistory.gifts.length})
                </h4>
                <div className="mt-2 space-y-1.5">
                  {treeHistory.gifts.length === 0 ? (
                    <p className="text-xs text-[#111]/60">No gifts recorded.</p>
                  ) : (
                    treeHistory.gifts.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between rounded-[10px] border border-[#111]/20 bg-white px-3 py-2 text-xs"
                      >
                        <span className="font-bold">{g.giver_name}</span>
                        <span className="tabular-nums">{formatNaira(g.amount_kobo)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase text-[#111]/70">
                  Reports ({treeHistory.reports.length})
                </h4>
                <div className="mt-2 space-y-1.5">
                  {treeHistory.reports.length === 0 ? (
                    <p className="text-xs text-[#111]/60">No reports for this tree.</p>
                  ) : (
                    treeHistory.reports.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-[10px] border border-[#111]/20 bg-white px-3 py-2 text-xs"
                      >
                        <div className="font-bold">{r.reason}</div>
                        <div className="text-[#111]/60">{r.status}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {drawerUser && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>{drawerUser.display_name || "Grove User"}</DialogTitle>
                <DialogDescription>{drawerUser.email}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap gap-2">
                <Badge variant={drawerUser.is_banned ? "danger" : "success"}>
                  {drawerUser.is_banned ? "Banned" : "Active"}
                </Badge>
                {drawerUser.bank_name && <Badge variant="info">{drawerUser.bank_name}</Badge>}
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase text-[#111]/70">
                  Payout History ({userHistory.payouts.length})
                </h4>
                <div className="mt-2 space-y-1.5">
                  {userHistory.payouts.length === 0 ? (
                    <p className="text-xs text-[#111]/60">No payout requests yet.</p>
                  ) : (
                    userHistory.payouts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-[10px] border border-[#111]/20 bg-white px-3 py-2 text-xs"
                      >
                        <span className="font-bold">{formatNaira(p.amount_kobo)}</span>
                        <Badge
                          variant={
                            p.status === "paid"
                              ? "success"
                              : p.status === "pending"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {p.status}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Dialog>

      {/* Freeze / Ban / Restore Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(o) => !o && setConfirmTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmTarget?.kind === "tree"
                ? confirmTarget.nextFrozen
                  ? "Freeze Tree"
                  : "Restore Tree"
                : confirmTarget?.nextBanned
                  ? "Ban User"
                  : "Restore User"}
            </DialogTitle>
            <DialogDescription>
              Provide a reason for the audit log (requires recent re-authentication).
            </DialogDescription>
          </DialogHeader>
          <div className="mt-3 space-y-3">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (min 3 characters)..."
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={reason.trim().length < 3 || busy}
              onClick={() => void handleConfirmModeration()}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
