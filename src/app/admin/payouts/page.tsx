"use client";

import { useMemo, useState } from "react";
import { useAdminData, type AdminDataset } from "@/components/admin/AdminShell";
import { Card, CardContent } from "@/components/ui/card";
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
import { useToast } from "@/components/ToastProvider";
import { formatNaira } from "@/lib/security";

type PayoutRow = AdminDataset["payouts"][number];

export default function AdminPayoutsPage() {
  const { data, runAction } = useAdminData();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "paid" | "rejected">("all");
  const [revealed, setRevealed] = useState<Record<string, string>>({});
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
    if (statusFilter === "all") return data.payouts;
    return data.payouts.filter((p) => p.status === statusFilter);
  }, [data, statusFilter]);

  const [revealingId, setRevealingId] = useState<string | null>(null);

  async function revealBank(payoutId: string) {
    setRevealingId(payoutId);
    try {
      const res = await runAction({ action: "reveal_payout_bank", payoutId });
      const p = res?.payout as { account_number?: string } | undefined;
      if (p?.account_number) {
        setRevealed((prev) => ({ ...prev, [payoutId]: p.account_number! }));
      } else if (res && "ok" in res && res.ok === false) {
        const errObj = res as { error?: string; requiresReauth?: boolean };
        showToast(
          errObj.requiresReauth
            ? "Please sign in again to continue."
            : errObj.error || "Could not reveal account number.",
          "error"
        );
      }
    } finally {
      setRevealingId((curr) => (curr === payoutId ? null : curr));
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
        requiresReauth?: boolean;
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
        showToast(
          res?.requiresReauth
            ? "Please sign in again to continue."
            : res?.error || "Could not update payout.",
          "error"
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#12372A]">Payouts Queue</h1>
          <p className="text-xs font-medium text-[#111]/65">
            Bank details are masked by default. Revealing, approving, or rejecting requires
            recent re-auth (15m) and is logged to the audit log.
          </p>
        </div>

        <div className="inline-flex rounded-[12px] border-[2px] border-[#111] bg-white p-0.5">
          {(["all", "pending", "paid", "rejected"] as const).map((st) => (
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
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm font-medium text-[#111]/60">
            No payouts in this status.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <Card key={p.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-2xl text-[#12372A] tabular-nums">
                      {formatNaira(p.amount_kobo)}
                    </span>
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
                  <div className="space-y-0.5 text-xs font-bold text-[#111]/85">
                    <div>
                      <span className="text-[#111]/60">Account name:</span> {p.account_name}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        <span className="text-[#111]/60">Bank:</span> {p.bank_name}
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        <span className="text-[#111]/60">Account:</span>{" "}
                        {revealed[p.id] ?? p.account_number_masked}
                      </span>
                      {revealed[p.id] && (
                        <button
                          type="button"
                          onClick={() => void copyAccountNumber(p.id, revealed[p.id])}
                          className="rounded-md border border-[#111] bg-[#FFF6E5] px-2 py-0.5 text-[11px] font-bold hover:bg-[#FFE27A] cursor-pointer"
                        >
                          {copiedId === p.id ? "Copied!" : "Copy"}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-[#111]/60">
                    Requested {new Date(p.created_at).toLocaleString()}
                    {p.transfer_ref ? ` · Ref: ${p.transfer_ref}` : ""}
                    {p.rejection_reason ? ` · Reason: ${p.rejection_reason}` : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!revealed[p.id] && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={revealingId === p.id}
                      onClick={() => void revealBank(p.id)}
                    >
                      {revealingId === p.id ? "Revealing…" : "Reveal account"}
                    </Button>
                  )}

                  {p.status === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setActionModal({ mode: "pay", payout: p });
                          setInputVal("");
                        }}
                      >
                        Approve & Mark Paid
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setActionModal({ mode: "reject", payout: p });
                          setInputVal("");
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(actionModal)} onOpenChange={(o) => !o && setActionModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionModal?.mode === "pay" ? "Mark Payout Paid" : "Reject Payout Request"}
            </DialogTitle>
            <DialogDescription>
              {actionModal?.mode === "pay"
                ? "Enter the bank transfer reference. The owner will be notified by email."
                : "Enter a rejection reason. The owner's available balance will be restored."}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-3 space-y-3">
            {actionModal && (
              <div className="rounded-[12px] border-[1.5px] border-[#111] bg-[#FFF6E5] p-3 text-xs font-bold">
                {formatNaira(actionModal.payout.amount_kobo)} →{" "}
                {actionModal.payout.bank_name} ({actionModal.payout.account_name})
              </div>
            )}
            <Input
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={
                actionModal?.mode === "pay"
                  ? "Transfer reference (min 3 chars)..."
                  : "Rejection reason (min 3 chars)..."
              }
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setActionModal(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={actionModal?.mode === "pay" ? "secondary" : "destructive"}
              disabled={inputVal.trim().length < 3 || busy}
              onClick={() => void handleConfirmModal()}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
