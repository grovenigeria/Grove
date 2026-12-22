"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useAdminData, exportCsv, type AdminDataset } from "@/components/admin/AdminShell";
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
} from "@/components/ui/dialog";
import { formatNaira } from "@/lib/security";

type GiftRow = AdminDataset["gifts"][number];

export default function AdminRevenuePage() {
  const { data, runAction } = useAdminData();
  const [statusFilter, setStatusFilter] = useState<"all" | "confirmed" | "pending" | "failed">("all");
  const [refundTarget, setRefundTarget] = useState<GiftRow | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredGifts = useMemo(() => {
    if (!data) return [];
    if (statusFilter === "all") return data.gifts;
    return data.gifts.filter((g) => g.status === statusFilter);
  }, [data, statusFilter]);

  async function handleToggleHide(g: GiftRow) {
    setBusyId(g.id);
    await runAction({
      action: "toggle_gift_hidden",
      giftId: g.id,
      isHidden: !g.is_hidden,
    });
    setBusyId(null);
  }

  async function handleConfirmRefund() {
    if (!refundTarget || refundReason.trim().length < 3) return;
    setBusyId(refundTarget.id);
    await runAction({
      action: "refund_gift",
      giftId: refundTarget.id,
      reason: refundReason.trim(),
    });
    setBusyId(null);
    setRefundTarget(null);
    setRefundReason("");
  }

  const columns: ColumnDef<GiftRow>[] = [
    {
      accessorKey: "created_at",
      header: "Date",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-[#111]/70 tabular-nums">
          {new Date(row.original.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      accessorKey: "giver_name",
      header: "Giver",
      cell: ({ row }) => (
        <span className="font-bold">
          {row.original.is_anonymous ? "Anonymous" : row.original.giver_name}
        </span>
      ),
    },
    {
      id: "tree",
      header: "Tree",
      accessorFn: (row) => row.trees?.title ?? row.tree_id,
      cell: ({ row }) => (
        <span className="text-xs font-medium">{row.original.trees?.title ?? "Tree"}</span>
      ),
    },
    {
      accessorKey: "quantity",
      header: "Boxes",
      cell: ({ row }) => (
        <span className="font-bold tabular-nums">×{row.original.quantity || 1}</span>
      ),
    },
    {
      accessorKey: "amount_kobo",
      header: "Amount",
      cell: ({ row }) => (
        <span className="font-bold tabular-nums">
          {formatNaira(row.original.amount_kobo)}
        </span>
      ),
    },
    {
      accessorKey: "fee_kobo",
      header: "Fee",
      cell: ({ row }) => (
        <span className="text-xs text-[#111]/70 tabular-nums">
          {formatNaira(row.original.fee_kobo)}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const s = row.original.status;
        return (
          <Badge
            variant={
              s === "confirmed" ? "success" : s === "pending" ? "warning" : "danger"
            }
          >
            {s}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const g = row.original;
        return (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busyId === g.id}
              onClick={() => void handleToggleHide(g)}
            >
              {g.is_hidden ? "Unhide" : "Flag / Hide"}
            </Button>
            {g.status === "confirmed" && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={busyId === g.id}
                onClick={() => {
                  setRefundTarget(g);
                  setRefundReason("");
                }}
              >
                Refund
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  if (!data) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl text-[#12372A]">Revenue & Gifts</h1>
        <p className="text-xs font-medium text-[#111]/65">
          Filter, sort, export, flag, or refund gift transactions.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={filteredGifts}
        searchPlaceholder="Filter by giver or tree..."
        emptyMessage="No gifts match this filter."
        onExportCsv={() =>
          exportCsv(
            "grove-gifts.csv",
            filteredGifts.map((g) => ({
              id: g.id,
              tree: g.trees?.title ?? g.tree_id,
              giver: g.is_anonymous ? "Anonymous" : g.giver_name,
              boxes: g.quantity,
              amount_ngn: Math.round(g.amount_kobo / 100),
              fee_ngn: Math.round(g.fee_kobo / 100),
              status: g.status,
              hidden: g.is_hidden,
              created_at: g.created_at,
            }))
          )
        }
        toolbarExtra={
          <div className="inline-flex rounded-[12px] border-[2px] border-[#111] bg-white p-0.5">
            {(["all", "confirmed", "pending", "failed"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-[8px] px-2.5 py-1 text-xs font-bold capitalize cursor-pointer ${
                  statusFilter === st ? "bg-[#FFE27A] text-[#111]" : "text-[#111]/70"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
      />

      <Dialog open={Boolean(refundTarget)} onOpenChange={(o) => !o && setRefundTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refund & Reverse Gift</DialogTitle>
            <DialogDescription>
              This marks the gift failed, hides its ornament, and records a refund debit in
              the ledger (requires recent re-auth).
            </DialogDescription>
          </DialogHeader>
          {refundTarget && (
            <div className="mt-3 space-y-3">
              <div className="rounded-[12px] border-[1.5px] border-[#111] bg-[#FFF6E5] p-3 text-xs font-bold">
                {refundTarget.giver_name} · {formatNaira(refundTarget.amount_kobo)} on{" "}
                {refundTarget.trees?.title ?? "Tree"}
              </div>
              <Input
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason for refund (min 3 chars)..."
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={refundReason.trim().length < 3 || busyId !== null}
              onClick={() => void handleConfirmRefund()}
            >
              Confirm Refund
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
