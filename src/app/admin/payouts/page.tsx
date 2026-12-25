"use client";

import { useMemo, useState } from "react";
import { Check, Copy, CreditCard, Eye } from "lucide-react";
import { AdminPageHeader, useAdminData, type AdminDataset } from "@/components/admin/AdminShell";
import {
  AdminButton,
  AdminCard,
  AdminCardContent,
  AdminConfirmDialog,
  AdminDrawer,
  AdminEmptyState,
  AdminSkeleton,
  StatusChip,
} from "@/components/admin/ui";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ToastProvider";
import { formatNaira } from "@/lib/security";

type PayoutRow = AdminDataset["payouts"][number];

const STATUS_PRIORITY: Record<PayoutRow["status"], number> = {
  pending: 0,
  paid: 1,
  rejected: 2,
};

export default function AdminPayoutsPage() {
  const { data, runAction } = useAdminData();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "paid" | "rejected">("all");
  const [revealed, setRevealed] = useState<
    Record<string, { account_number: string; bank_name: string; account_name: string }>
  >({});
  const [drawerPayout, setDrawerPayout] = useState<PayoutRow | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionModal, setActionModal] = useState<
    | { mode: "pay"; payout: PayoutRow }
    | { mode: "reject"; payout: PayoutRow }
    | null
  >(null);
  const [inputVal, setInputVal] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    if (!data) return [];
    const list =
      statusFilter === "all"
        ? [...data.payouts]
        : data.payouts.filter((p) => p.status === statusFilter);
    // Pending first, then newest
    return list.sort((a, b) => {
      const pDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [data, statusFilter]);

  async function openRevealDrawer(payout: PayoutRow) {
    setDrawerPayout(payout);
    if (revealed[payout.id]) return;

    setRevealingId(payout.id);
    try {
      const res = await runAction({ action: "reveal_payout_bank", payoutId: payout.id });
      const p = res?.payout as
        | { account_number?: string; bank_name?: string; account_name?: string }
        | undefined;
      if (p?.account_number) {
        setRevealed((prev) => ({
          ...prev,
          [payout.id]: {
            account_number: p.account_number!,
            bank_name: p.bank_name || payout.bank_name,
            account_name: p.account_name || payout.account_name,
          },
        }));
      } else if (res && "ok" in res && res.ok === false) {
        const errObj = res as { error?: string };
        showToast(errObj.error || "Could not reveal account number.", "error");
        setDrawerPayout(null);
      }
    } finally {
      setRevealingId((curr) => (curr === payout.id ? null : curr));
    }
  }

  async function copyAccountNumber(payoutId: string, accountNumber: string) {
    await navigator.clipboard.writeText(accountNumber);
    setCopiedId(payoutId);
    setTimeout(() => setCopiedId((curr) => (curr === payoutId ? null : curr)), 2000);
  }

  async function handleConfirmModal() {
    if (!actionModal || inputVal.trim().length < 3) return;
    setBusy(true);
    try {
      const payload =
        actionModal.mode === "pay"
          ? {
              action: "mark_payout_paid",
              payoutId: actionModal.payout.id,
              transferRef: inputVal.trim(),
            }
          : {
              action: "mark_payout_rejected",
              payoutId: actionModal.payout.id,
              reason: inputVal.trim(),
            };
      const res = (await runAction(payload)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (res && res.ok !== false && !res.error) {
        showToast(
          actionModal.mode === "pay"
            ? "Payout marked as paid."
            : "Payout rejected and balance restored.",
          "success"
        );
        setActionModal(null);
        setInputVal("");
      } else {
        showToast(res?.error || "Could not update payout.", "error");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!data) return null;

  const drawerDetails = drawerPayout ? revealed[drawerPayout.id] : undefined;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Payouts Queue"
        description="Pending requests appear first. Revealing, approving, or rejecting requires step-up verification and is logged."
        actions={
          <div className="inline-flex max-w-full overflow-x-auto rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-0.5">
            {(["all", "pending", "paid", "rejected"] as const).map((st) => (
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
        }
      />

      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={CreditCard}
          title="No payouts in this status"
          description="Pending, paid, and rejected payout requests will appear here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <AdminCard key={p.id}>
              <AdminCardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-2xl text-[#12372A] tabular-nums">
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
                  <div className="space-y-0.5 text-xs text-[#111]/85">
                    <div>
                      <span className="text-[#111]/55">Account name:</span>{" "}
                      <span className="font-semibold">{p.account_name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[#111]/55">Bank:</span>
                      <span className="font-medium">{p.bank_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-medium">
                        {revealed[p.id]?.account_number ?? p.account_number_masked}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#111]/55">
                    Requested {new Date(p.created_at).toLocaleString()}
                    {p.transfer_ref ? ` · Ref: ${p.transfer_ref}` : ""}
                    {p.rejection_reason ? ` · Reason: ${p.rejection_reason}` : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AdminButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void openRevealDrawer(p)}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{revealed[p.id] ? "View bank details" : "Reveal account"}</span>
                  </AdminButton>

                  {p.status === "pending" && (
                    <>
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setActionModal({ mode: "pay", payout: p });
                          setInputVal("");
                        }}
                      >
                        Approve &amp; Mark Paid
                      </AdminButton>
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setActionModal({ mode: "reject", payout: p });
                          setInputVal("");
                        }}
                      >
                        Reject
                      </AdminButton>
                    </>
                  )}
                </div>
              </AdminCardContent>
            </AdminCard>
          ))}
        </div>
      )}

      {/* Reveal Account Drawer */}
      <AdminDrawer
        open={Boolean(drawerPayout)}
        onOpenChange={(o) => !o && setDrawerPayout(null)}
        title="Payout Bank Details"
        description={
          drawerPayout
            ? `Payout of ${formatNaira(drawerPayout.amount_kobo)} · ${drawerPayout.status}`
            : undefined
        }
      >
        {drawerPayout && (
          <div className="space-y-4">
            {revealingId === drawerPayout.id && !drawerDetails ? (
              <div className="space-y-3" aria-label="Revealing bank details">
                <AdminSkeleton className="h-16 w-full" />
                <AdminSkeleton className="h-16 w-full" />
                <AdminSkeleton className="h-16 w-full" />
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5">
                  <div className="text-[11px] font-medium text-[#111]/55">Account name</div>
                  <div className="mt-0.5 font-semibold text-[#111]">
                    {drawerDetails?.account_name ?? drawerPayout.account_name}
                  </div>
                </div>

                <div className="rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5">
                  <div className="text-[11px] font-medium text-[#111]/55">Bank</div>
                  <div className="mt-0.5 font-semibold text-[#111]">
                    {drawerDetails?.bank_name ?? drawerPayout.bank_name}
                  </div>
                </div>

                <div className="rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/60 p-3.5">
                  <div className="text-[11px] font-medium text-[#111]/55">Account number</div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-lg font-bold tracking-wider text-[#12372A] tabular-nums">
                      {drawerDetails?.account_number ?? drawerPayout.account_number_masked}
                    </span>
                    {drawerDetails?.account_number && (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void copyAccountNumber(
                            drawerPayout.id,
                            drawerDetails.account_number
                          )
                        }
                      >
                        {copiedId === drawerPayout.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#125B33]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </AdminButton>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </AdminDrawer>

      {/* Approve / Reject Confirm Dialog */}
      <AdminConfirmDialog
        open={Boolean(actionModal)}
        onOpenChange={(o) => !o && setActionModal(null)}
        title={
          actionModal?.mode === "pay" ? "Approve & Mark Payout Paid" : "Reject Payout"
        }
        description={
          actionModal
            ? actionModal.mode === "pay"
              ? `Enter the bank transfer reference for ${formatNaira(
                  actionModal.payout.amount_kobo
                )} to ${actionModal.payout.account_name}.`
              : `Enter a rejection reason. ${formatNaira(
                  actionModal.payout.amount_kobo
                )} will be restored to the owner's balance.`
            : undefined
        }
        confirmLabel={actionModal?.mode === "pay" ? "Mark Paid" : "Reject Payout"}
        destructive={actionModal?.mode === "reject"}
        loading={busy}
        onConfirm={() => void handleConfirmModal()}
      >
        <Input
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={
            actionModal?.mode === "pay"
              ? "Transfer reference (min 3 chars)..."
              : "Rejection reason (min 3 chars)..."
          }
          className="h-11 rounded-[10px] border border-[#E5DDD0] bg-white text-sm shadow-none"
        />
      </AdminConfirmDialog>
    </div>
  );
}
