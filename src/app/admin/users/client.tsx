"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Trees, Users } from "lucide-react";
import { AdminPageHeader, useAdminData, type AdminDataset } from "@/components/admin/AdminShell";
import {
  AdminButton,
  AdminCard,
  AdminCardContent,
  AdminDrawer,
  AdminEmptyState,
  StatusChip,
} from "@/components/admin/ui";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { formatNaira } from "@/lib/security";
import {
  TreeModerationDialog,
  TreeStateChip,
  type TreeModerationAction,
} from "@/components/admin/TreeModerationDialog";

type TreeRow = AdminDataset["trees"][number];
type UserRow = AdminDataset["users"][number];

export default function AdminUsersPage() {
  const { data, runAction } = useAdminData();
  const [tab, setTab] = useState<"trees" | "users">("trees");
  const [mobileQuery, setMobileQuery] = useState("");
  const [drawerTree, setDrawerTree] = useState<TreeRow | null>(null);
  const [drawerUser, setDrawerUser] = useState<UserRow | null>(null);
  const [moderationAction, setModerationAction] = useState<TreeModerationAction | null>(null);

  const treeHistory = useMemo(() => {
    if (!data || !drawerTree) return { gifts: [], reports: [] };
    return {
      gifts: data.gifts.filter((g) => g.tree_id === drawerTree.id).slice(0, 10),
      reports: data.reports.filter((r) => r.tree_id === drawerTree.id),
    };
  }, [data, drawerTree]);

  const userHistory = useMemo(() => {
    if (!data || !drawerUser) return { payouts: [], trees: [] };
    return {
      payouts: data.payouts.filter((p) => p.owner_id === drawerUser.id).slice(0, 10),
      trees: data.trees.filter((t) => t.owner_id === drawerUser.id),
    };
  }, [data, drawerUser]);

  const filteredMobileTrees = useMemo(() => {
    if (!data) return [];
    const q = mobileQuery.trim().toLowerCase();
    if (!q) return data.trees;
    return data.trees.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        (t.users?.email ?? "").toLowerCase().includes(q)
    );
  }, [data, mobileQuery]);

  const filteredMobileUsers = useMemo(() => {
    if (!data) return [];
    const q = mobileQuery.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.display_name ?? "").toLowerCase().includes(q)
    );
  }, [data, mobileQuery]);

  const treeColumns: ColumnDef<TreeRow>[] = [
    {
      accessorKey: "title",
      header: "Tree",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDrawerTree(row.original)}
          className="text-left font-semibold text-[#12372A] hover:underline cursor-pointer"
        >
          {row.original.title}
        </button>
      ),
    },
    {
      accessorKey: "slug",
      header: "Link",
      cell: ({ row }) => (
        <span className="text-xs text-[#111]/70">grove.ng/{row.original.slug}</span>
      ),
    },
    {
      id: "owner",
      header: "Owner",
      accessorFn: (r) => r.users?.email ?? "",
      cell: ({ row }) => (
        <span className="text-xs text-[#111]/80">{row.original.users?.email ?? "—"}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <TreeStateChip tree={row.original} />,
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const t = row.original;
        const isEnded = Boolean(t.deleted_at || !t.is_active);
        return (
          <div className="flex items-center gap-1.5">
            <AdminButton
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDrawerTree(t)}
            >
              Details
            </AdminButton>
            {isEnded ? (
              <AdminButton
                type="button"
                size="sm"
                variant="primary"
                onClick={() =>
                  setModerationAction({
                    kind: "restore",
                    treeId: t.id,
                    treeTitle: t.title,
                  })
                }
              >
                Restore
              </AdminButton>
            ) : (
              <AdminButton
                type="button"
                size="sm"
                variant={t.is_frozen ? "secondary" : "destructive"}
                onClick={() =>
                  setModerationAction({
                    kind: "freeze",
                    treeId: t.id,
                    treeTitle: t.title,
                    nextFrozen: !t.is_frozen,
                  })
                }
              >
                {t.is_frozen ? "Unfreeze" : "Freeze"}
              </AdminButton>
            )}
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
          className="text-left font-semibold text-[#12372A] hover:underline cursor-pointer"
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
          <StatusChip variant="danger">Banned</StatusChip>
        ) : (
          <StatusChip variant="success">Active</StatusChip>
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
            <AdminButton
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDrawerUser(u)}
            >
              Details
            </AdminButton>
            <AdminButton
              type="button"
              size="sm"
              variant={u.is_banned ? "secondary" : "destructive"}
              onClick={() =>
                setModerationAction({
                  kind: "ban",
                  targetUserId: u.id,
                  treeTitle: u.display_name || u.email,
                  nextBanned: !u.is_banned,
                })
              }
            >
              {u.is_banned ? "Unban" : "Ban"}
            </AdminButton>
          </div>
        );
      },
    },
  ];

  if (!data) return null;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Users & Trees"
        description="Inspect account history, freeze trees, or ban/restore accounts."
        actions={
          <div className="inline-flex rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-0.5">
            <button
              type="button"
              onClick={() => setTab("trees")}
              className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold cursor-pointer ${
                tab === "trees"
                  ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                  : "text-[#111]/65 hover:text-[#111]"
              }`}
            >
              Trees ({data.trees.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("users")}
              className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold cursor-pointer ${
                tab === "users"
                  ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                  : "text-[#111]/65 hover:text-[#111]"
              }`}
            >
              Users ({data.users.length})
            </button>
          </div>
        }
      />

      {/* Mobile Stacked Cards */}
      <div className="space-y-3 md:hidden">
        <Input
          value={mobileQuery}
          onChange={(e) => setMobileQuery(e.target.value)}
          placeholder={tab === "trees" ? "Search trees..." : "Search users..."}
          className="h-11 rounded-[10px] border border-[#E5DDD0] bg-white text-sm shadow-none"
        />

        {tab === "trees" ? (
          filteredMobileTrees.length === 0 ? (
            <AdminEmptyState icon={Trees} title="No trees found" />
          ) : (
            filteredMobileTrees.map((t) => (
              <AdminCard key={t.id}>
                <AdminCardContent className="space-y-2.5 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDrawerTree(t)}
                      className="text-left font-semibold text-sm text-[#12372A] hover:underline cursor-pointer"
                    >
                      {t.title}
                    </button>
                    {t.is_frozen ? (
                      <StatusChip variant="danger">Frozen</StatusChip>
                    ) : !t.is_active ? (
                      <StatusChip variant="warning">Inactive</StatusChip>
                    ) : (
                      <StatusChip variant="success">Active</StatusChip>
                    )}
                  </div>
                  <div className="text-[#111]/65">
                    grove.ng/{t.slug} · {t.users?.email ?? "—"}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <AdminButton
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setDrawerTree(t)}
                    >
                      Details
                    </AdminButton>
                    {t.deleted_at || !t.is_active ? (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setModerationAction({
                            kind: "restore",
                            treeId: t.id,
                            treeTitle: t.title,
                          })
                        }
                      >
                        Restore
                      </AdminButton>
                    ) : (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant={t.is_frozen ? "secondary" : "destructive"}
                        onClick={() =>
                          setModerationAction({
                            kind: "freeze",
                            treeId: t.id,
                            treeTitle: t.title,
                            nextFrozen: !t.is_frozen,
                          })
                        }
                      >
                        {t.is_frozen ? "Unfreeze" : "Freeze"}
                      </AdminButton>
                    )}
                  </div>
                </AdminCardContent>
              </AdminCard>
            ))
          )
        ) : filteredMobileUsers.length === 0 ? (
          <AdminEmptyState icon={Users} title="No users found" />
        ) : (
          filteredMobileUsers.map((u) => (
            <AdminCard key={u.id}>
              <AdminCardContent className="space-y-2.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerUser(u)}
                    className="text-left font-semibold text-sm text-[#12372A] hover:underline truncate cursor-pointer"
                  >
                    {u.email}
                  </button>
                  {u.is_banned ? (
                    <StatusChip variant="danger">Banned</StatusChip>
                  ) : (
                    <StatusChip variant="success">Active</StatusChip>
                  )}
                </div>
                <div className="text-[#111]/65">
                  {u.display_name || "—"} · {u.bank_name || "No bank"}
                </div>
                <div className="flex gap-2 pt-1">
                  <AdminButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setDrawerUser(u)}
                  >
                    Details
                  </AdminButton>
                  <AdminButton
                    type="button"
                    size="sm"
                    variant={u.is_banned ? "secondary" : "destructive"}
                    onClick={() =>
                      setModerationAction({
                        kind: "ban",
                        targetUserId: u.id,
                        treeTitle: u.display_name || u.email,
                        nextBanned: !u.is_banned,
                      })
                    }
                  >
                    {u.is_banned ? "Unban" : "Ban"}
                  </AdminButton>
                </div>
              </AdminCardContent>
            </AdminCard>
          ))
        )}
      </div>

      {/* Desktop DataTable */}
      <div className="hidden md:block">
        <AdminCard className="p-4">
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
        </AdminCard>
      </div>

      {/* Tree Detail Drawer */}
      <AdminDrawer
        open={Boolean(drawerTree)}
        onOpenChange={(o) => !o && setDrawerTree(null)}
        title={drawerTree?.title ?? "Tree details"}
        description={drawerTree ? `grove.ng/${drawerTree.slug} · ${drawerTree.purpose}` : undefined}
      >
        {drawerTree && (
          <div className="space-y-5 text-xs">
            <div className="rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#111]/55">State:</span>
                <TreeStateChip tree={drawerTree} />
              </div>
              <div>
                <span className="text-[#111]/55">Owner:</span>{" "}
                <strong className="text-[#111]">{drawerTree.users?.email ?? "—"}</strong>
              </div>
              <div>
                <span className="text-[#111]/55">Mode:</span>{" "}
                <strong className="text-[#111]">{drawerTree.mode}</strong>
              </div>
              <div>
                <span className="text-[#111]/55">Created:</span>{" "}
                <strong className="text-[#111]">
                  {new Date(drawerTree.created_at).toLocaleString()}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <AdminButton
                type="button"
                size="sm"
                variant={drawerTree.is_frozen ? "secondary" : "destructive"}
                onClick={() =>
                  setModerationAction({
                    kind: "freeze",
                    treeId: drawerTree.id,
                    treeTitle: drawerTree.title,
                    nextFrozen: !drawerTree.is_frozen,
                  })
                }
              >
                {drawerTree.is_frozen ? "Unfreeze Tree" : "Freeze Tree"}
              </AdminButton>

              {(drawerTree.deleted_at || !drawerTree.is_active) && (
                <AdminButton
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    setModerationAction({
                      kind: "restore",
                      treeId: drawerTree.id,
                      treeTitle: drawerTree.title,
                    })
                  }
                >
                  Restore Ended Tree
                </AdminButton>
              )}

              {(drawerTree.users?.id || drawerTree.owner_id) && (
                <AdminButton
                  type="button"
                  size="sm"
                  variant={drawerTree.users?.is_banned ? "secondary" : "outline"}
                  onClick={() =>
                    setModerationAction({
                      kind: "ban",
                      targetUserId: (drawerTree.users?.id || drawerTree.owner_id) ?? "",
                      treeTitle: drawerTree.title,
                      treeSlug: drawerTree.slug,
                      nextBanned: !drawerTree.users?.is_banned,
                    })
                  }
                >
                  {drawerTree.users?.is_banned ? "Unban Owner" : "Ban Owner"}
                </AdminButton>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[#111]">
                Recent Gifts ({treeHistory.gifts.length})
              </h4>
              {treeHistory.gifts.length === 0 ? (
                <p className="text-[#111]/55">No gifts recorded in this window.</p>
              ) : (
                <div className="space-y-1.5">
                  {treeHistory.gifts.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-[10px] border border-[#EFE8DC] px-3 py-2"
                    >
                      <span className="font-medium">
                        {g.is_anonymous ? "Anonymous" : g.giver_name}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatNaira(g.amount_kobo)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[#111]">
                Reports ({treeHistory.reports.length})
              </h4>
              {treeHistory.reports.length === 0 ? (
                <p className="text-[#111]/55">No reports against this tree.</p>
              ) : (
                <div className="space-y-1.5">
                  {treeHistory.reports.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-[10px] border border-[#EFE8DC] bg-[#FEF2F2]/60 px-3 py-2"
                    >
                      <div className="font-semibold">{r.reason}</div>
                      {r.details && <div className="text-[#111]/70">{r.details}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </AdminDrawer>

      {/* User Detail Drawer */}
      <AdminDrawer
        open={Boolean(drawerUser)}
        onOpenChange={(o) => !o && setDrawerUser(null)}
        title={drawerUser?.display_name || drawerUser?.email || "User details"}
        description={drawerUser?.email}
      >
        {drawerUser && (
          <div className="space-y-5 text-xs">
            <div className="rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5 space-y-1">
              <div>
                <span className="text-[#111]/55">Status:</span>{" "}
                <strong className="text-[#111]">
                  {drawerUser.is_banned ? "Banned" : "Active"}
                </strong>
              </div>
              <div>
                <span className="text-[#111]/55">Bank:</span>{" "}
                <strong className="text-[#111]">{drawerUser.bank_name || "Not set"}</strong>
              </div>
              <div>
                <span className="text-[#111]/55">Joined:</span>{" "}
                <strong className="text-[#111]">
                  {new Date(drawerUser.created_at).toLocaleString()}
                </strong>
              </div>
            </div>

            <div className="flex gap-2">
              <AdminButton
                type="button"
                size="sm"
                variant={drawerUser.is_banned ? "secondary" : "destructive"}
                onClick={() =>
                  setModerationAction({
                    kind: "ban",
                    targetUserId: drawerUser.id,
                    treeTitle: drawerUser.display_name || drawerUser.email,
                    nextBanned: !drawerUser.is_banned,
                  })
                }
              >
                {drawerUser.is_banned ? "Unban Account" : "Ban Account"}
              </AdminButton>
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[#111]">
                Trees ({userHistory.trees.length})
              </h4>
              {userHistory.trees.length === 0 ? (
                <p className="text-[#111]/55">No trees created yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {userHistory.trees.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setDrawerUser(null);
                        setDrawerTree(t);
                      }}
                      className="flex w-full items-center justify-between rounded-[10px] border border-[#EFE8DC] px-3 py-2 text-left hover:bg-[#FAF6EE] cursor-pointer"
                    >
                      <span className="font-medium text-[#12372A] truncate">
                        {t.title}
                      </span>
                      <TreeStateChip tree={t} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[#111]">
                Payout History ({userHistory.payouts.length})
              </h4>
              {userHistory.payouts.length === 0 ? (
                <p className="text-[#111]/55">No payouts requested.</p>
              ) : (
                <div className="space-y-1.5">
                  {userHistory.payouts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-[10px] border border-[#EFE8DC] px-3 py-2"
                    >
                      <span className="font-semibold tabular-nums">
                        {formatNaira(p.amount_kobo)}
                      </span>
                      <StatusChip
                        variant={
                          p.status === "paid"
                            ? "success"
                            : p.status === "pending"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {p.status}
                      </StatusChip>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </AdminDrawer>

      <TreeModerationDialog
        action={moderationAction}
        onClose={() => setModerationAction(null)}
        runAction={runAction}
      />
    </div>
  );
}
