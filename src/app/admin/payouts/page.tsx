"use client";

import { useState } from "react";
import { useAdminData, exportCsv } from "@/components/admin/AdminShell";
import { formatNaira } from "@/lib/security";

export default function AdminPayoutsPage() {
  const { data, runAction } = useAdminData();
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [transferRef, setTransferRef] = useState<Record<string, string>>({});
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});

  if (!data) return null;

  const totalPendingKobo = data.payouts
    .filter((p) => p.status === "pending")
    .reduce((s, p) => s + Number(p.amount_kobo || 0), 0);

  async function handleReveal(payoutId: string) {
    const res = await runAction({ action: "reveal_payout_bank", payoutId });
    const acct = (res?.payout as { account_number?: string } | undefined)?.account_number;
    if (acct) {
      setRevealed((prev) => ({ ...prev, [payoutId]: acct }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#12372A]">Payouts Queue</h1>
          <p className="text-sm font-semibold text-[#111]/70">
            Total pending owed: <span className="tabular-nums">{formatNaira(totalPendingKobo)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportCsv(
              "grove-payouts.csv",
              data.payouts.map((p) => ({
                id: p.id,
                amountNaira: p.amount_kobo / 100,
                bank: p.bank_name,
                accountMasked: p.account_number_masked,
                status: p.status,
                createdAt: p.created_at,
              }))
            )
          }
          className="rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-xs font-bold shadow-[3px_3px_0_#111]"
        >
          Export CSV
        </button>
      </div>

      <div className="space-y-4">
        {data.payouts.map((p) => (
          <div
            key={p.id}
            className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="font-display text-2xl text-[#12372A] tabular-nums">
                  {formatNaira(p.amount_kobo)}
                </div>
                <div className="mt-1 text-sm font-semibold">
                  {p.bank_name} ·{" "}
                  <span className="tabular-nums">
                    {revealed[p.id] ?? p.account_number_masked}
                  </span>{" "}
                  · {p.account_name}
                </div>
                {!revealed[p.id] && (
                  <button
                    type="button"
                    onClick={() => handleReveal(p.id)}
                    className="mt-1 text-xs font-bold text-[#FF6B35] underline"
                  >
                    Reveal full account number (logged)
                  </button>
                )}
              </div>
              <span
                className={`rounded-full border-[2px] border-[#111] px-3 py-1 text-xs font-bold uppercase ${
                  p.status === "paid"
                    ? "bg-[#7BD389]"
                    : p.status === "rejected"
                      ? "bg-[#E8B4A0]"
                      : "bg-[#FFE27A]"
                }`}
              >
                {p.status}
              </span>
            </div>

            {p.status === "pending" && (
              <div className="mt-4 grid gap-3 border-t border-[#111]/10 pt-4 sm:grid-cols-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Transfer ref (e.g. PSK-123)"
                    value={transferRef[p.id] ?? ""}
                    onChange={(e) =>
                      setTransferRef((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    className="nb-input flex-1 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runAction({
                        action: "mark_payout_paid",
                        payoutId: p.id,
                        transferRef: transferRef[p.id] || `MANUAL_${Date.now()}`,
                      })
                    }
                    className="rounded-[10px] border-[2px] border-[#111] bg-[#7BD389] px-3 py-1.5 text-xs font-bold"
                  >
                    Mark Paid
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Rejection reason"
                    value={rejectReason[p.id] ?? ""}
                    onChange={(e) =>
                      setRejectReason((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    className="nb-input flex-1 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runAction({
                        action: "mark_payout_rejected",
                        payoutId: p.id,
                        reason: rejectReason[p.id] || "Account verification failed",
                      })
                    }
                    className="rounded-[10px] border-[2px] border-[#111] bg-[#FF6B35] px-3 py-1.5 text-xs font-bold"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
