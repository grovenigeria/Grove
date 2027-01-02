"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Gift } from "lucide-react";
import { AdminPageHeader, useAdminData, exportCsv, type AdminDataset } from "@/components/admin/AdminShell";
import {
  AdminButton,
  AdminCard,
  AdminCardContent,
  AdminConfirmDialog,
  AdminEmptyState,
  StatusChip,
} from "@/components/admin/ui";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ToastProvider";
import { formatNaira } from "@/lib/security";

type GiftRow = AdminDataset["gifts"][number];

export default function AdminRevenuePage() {
  const { data, runAction } = useAdminData();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<"all" | "confirmed" | "pending" | "failed">("all");
  const [mobileQuery, setMobileQuery] = useState("");
  const [refundTarget, setRefundTarget] = useState<GiftRow | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredGifts = useMemo(() => {
    if (!data) return [];
    if (statusFilter === "all") return data.gifts;
    return data.gifts.filter((g) => g.status === statusFilter);
  }, [data, statusFilter]);

  const mobileGifts = useMemo(() => {
    const q = mobileQuery.trim().toLowerCase();
    if (!q) return filteredGifts;
    return filteredGifts.filter(
      (g) =>
        g.giver_name.toLowerCase().includes(q) ||
        (g.trees?.title ?? "").toLowerCase().includes(q)
    );
  }, [filteredGifts, mobileQuery]);

  async function handleToggleHide(g: GiftRow) {
    setBusyId(g.id);
    const res = (await runAction({
      action: "toggle_gift_hidden",
      giftId: g.id,
      isHidden: !g.is_hidden,
    })) as { ok?: boolean; error?: string } | null;
    setBusyId(null);
    if (res && res.ok !== false && !res.error) {
      showToast(g.is_hidden ? "Gift unhidden." : "Gift hidden from public tree.", "success");
    } else {
      showToast(res?.error || "Could not update gift.", "error");
    }
  }

  async function handleRecheckGift(g: GiftRow) {
    setBusyId(g.id);
    const res = (await runAction({
      action: "recheck_gift",
      giftId: g.id,
    })) as { ok?: boolean; status?: string; error?: string } | null;
    setBusyId(null);
    if (!res || res.ok === false || res.error) {
      showToast(res?.error || "Could not re-check payment.", "error");
      return;
    }
    if (res.status === "confirmed") {
      showToast("Payment confirmed!", "success");
    } else if (res.status === "underpaid") {
      showToast("Underpayment detected — flagged in Needs Review.", "info");
    } else {
      showToast("Still awaiting confirmation.", "info");
    }
  }

  async function handleConfirmRefund() {
    if (!refundTarget || refundReason.trim().length < 3) return;
    setBusyId(refundTarget.id);
    const res = (await runAction({
      action: "refund_gift",
      giftId: refundTarget.id,
      reason: refundReason.trim(),
    })) as { ok?: boolean; error?: string } | null;
    setBusyId(null);
    if (res && res.ok !== false && !res.error) {
      showToast("Gift refunded and ledger updated.", "success");
      setRefundTarget(null);
      setRefundReason("");
    } else {
      showToast(res?.error || "Could not refund gift.", "error");
    }
  }

  function handleExport() {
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
    );
  }

  const columns: ColumnDef<GiftRow>[] = [
    {
      accessorKey: "created_at",
      header: "Date",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-[#111]/65 tabular-nums">
          {new Date(row.original.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      accessorKey: "giver_name",
      header: "Giver",
      cell: ({ row }) => (
        <span className="font-semibold text-[#111]">
          {row.original.is_anonymous ? "Anonymous" : row.original.giver_name}
        </span>
      ),
    },
    {
      id: "tree",
      header: "Tree",
      accessorFn: (row) => row.trees?.title ?? row.tree_id,
      cell: ({ row }) => (
        <span className="text-xs text-[#111]/80">{row.original.trees?.title ?? "Tree"}</span>
      ),
    },
    {
      accessorKey: "quantity",
      header: "Boxes",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">×{row.original.quantity || 1}</span>
      ),
    },
    {
      accessorKey: "amount_kobo",
      header: "Amount",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">
          {formatNaira(row.original.amount_kobo)}
        </span>
      ),
    },
    {
      accessorKey: "fee_kobo",
      header: "Fee",
      cell: ({ row }) => (
        <span className="text-xs text-[#111]/65 tabular-nums">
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
          <StatusChip
            variant={
              s === "confirmed" ? "success" : s === "pending" ? "warning" : "danger"
            }
          >
            {s === "pending" ? "Awaiting confirmation" : s}
          </StatusChip>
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
            {g.status === "pending" && (
              <AdminButton
                type="button"
                size="sm"
                variant="outline"
                disabled={busyId === g.id}
                onClick={() => void handleRecheckGift(g)}
              >
                {busyId === g.id ? "Checking..." : "Re-check now"}
              </AdminButton>
            )}
            <AdminButton
              type="button"
              size="sm"
              variant="outline"
              disabled={busyId === g.id}
              onClick={() => void handleToggleHide(g)}
            >
              {g.is_hidden ? "Unhide" : "Flag / Hide"}
            </AdminButton>
            {g.status === "confirmed" && (
              <AdminButton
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
              </AdminButton>
            )}
          </div>
        );
      },
    },
  ];

  if (!data) return null;

  const statusTabs = (
    <div className="inline-flex max-w-full overflow-x-auto rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-0.5">
      {(["all", "confirmed", "pending", "failed"] as const).map((st) => (
        <button
          key={st}
          type="button"
          onClick={() => setStatusFilter(st)}
          className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-2.5 text-xs font-semibold capitalize cursor-pointer ${
            statusFilter === st
              ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
              : "text-[#111]/65 hover:text-[#111]"
          }`}
        >
          {st}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Revenue & Gifts"
        description="Filter, sort, export, flag, or refund gift transactions."
      />

      {/* Mobile Stacked Cards */}
      <div className="space-y-3 md:hidden">
        <div className="flex flex-col gap-2">
          <Input
            value={mobileQuery}
            onChange={(e) => setMobileQuery(e.target.value)}
            placeholder="Filter by giver or tree..."
            className="h-11 rounded-[10px] border border-[#E5DDD0] bg-white text-sm shadow-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {statusTabs}
            <AdminButton type="button" size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export</span>
            </AdminButton>
          </div>
        </div>

        {mobileGifts.length === 0 ? (
          <AdminEmptyState icon={Gift} title="No gifts match this filter" />
        ) : (
          mobileGifts.map((g) => (
            <AdminCard key={g.id}>
              <AdminCardContent className="space-y-2.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-[#111]">
                      {g.is_anonymous ? "Anonymous" : g.giver_name}
                    </div>
                    <div className="text-[#111]/60">
                      {g.trees?.title ?? "Tree"} · ×{g.quantity || 1} boxes
                    </div>
                  </div>
                  <StatusChip
                    variant={
                      g.status === "confirmed"
                        ? "success"
                        : g.status === "pending"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {g.status === "pending" ? "Awaiting confirmation" : g.status}
                  </StatusChip>
                </div>

                <div className="flex items-center justify-between text-[#111]/75 tabular-nums">
                  <span>
                    Amount: <strong>{formatNaira(g.amount_kobo)}</strong> (Fee{" "}
                    {formatNaira(g.fee_kobo)})
                  </span>
                  <span>{new Date(g.created_at).toLocaleDateString()}</span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <AdminButton
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === g.id}
                    onClick={() => void handleToggleHide(g)}
                  >
                    {g.is_hidden ? "Unhide" : "Flag / Hide"}
                  </AdminButton>
                  {g.status === "confirmed" && (
                    <AdminButton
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
                    </AdminButton>
                  )}
                </div>
              </AdminCardContent>
            </AdminCard>
          ))
        )}
      </div>

      {/* Desktop DataTable */}
      <div className="hidden md:block">
        <AdminCard className="p-4">
          <DataTable
            columns={columns}
            data={filteredGifts}
            searchPlaceholder="Filter by giver or tree..."
            emptyMessage="No gifts match this filter."
            onExportCsv={handleExport}
            toolbarExtra={statusTabs}
          />
        </AdminCard>
      </div>

      <AdminConfirmDialog
        open={Boolean(refundTarget)}
        onOpenChange={(o) => !o && setRefundTarget(null)}
        title="Refund & Reverse Gift"
        description="This marks the gift failed, hides its ornament, and records a refund debit in the ledger."
        confirmLabel="Confirm Refund"
        destructive
        loading={busyId !== null}
        onConfirm={() => void handleConfirmRefund()}
      >
        {refundTarget && (
          <div className="space-y-3">
            <div className="rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-3 text-xs font-semibold text-[#111]">
              {refundTarget.giver_name} · {formatNaira(refundTarget.amount_kobo)} on{" "}
              {refundTarget.trees?.title ?? "Tree"}
            </div>
            <Input
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Reason for refund (min 3 chars)..."
              className="h-11 rounded-[10px] border border-[#E5DDD0] bg-white text-sm shadow-none"
            />
          </div>
        )}
      </AdminConfirmDialog>
    </div>
  );
}
