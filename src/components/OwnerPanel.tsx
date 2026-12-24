"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import type { OwnerTreePayload } from "@/lib/types";
import { formatNaira } from "@/lib/security";
import { getGiftOwnerReceivesKobo, getGiftPaidKobo } from "@/lib/owner-balance";
import {
  canSaveVerifiedBank,
  isSavedAccountVerified,
  updateBankField,
  type BankVerificationState,
} from "@/lib/bank-resolver";
import { findNigerianBank } from "@/lib/nigerian-banks";
import { BankSelect } from "./ui/bank-select";
import { useToast } from "./ToastProvider";
import { LoadErrorCard, OwnerPanelSkeleton } from "./ui/skeletons";

interface OwnerPanelProps {
  slug: string;
  treeContainerRef: React.RefObject<HTMLDivElement | null>;
  onVisibilityChanged: () => void;
}

interface ExtendedOwnerPayload extends OwnerTreePayload {
  summary?: {
    totalRaisedKobo: number;
    totalFeesKobo: number;
    availableBalanceKobo: number;
    totalBoxes: number;
    giftCount: number;
    minPayoutKobo?: number;
  };
}

export function OwnerPanel({
  slug,
  treeContainerRef,
  onVisibilityChanged,
}: OwnerPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState<ExtendedOwnerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Edit title state
  const [editTitle, setEditTitle] = useState("");

  // Bank settings state
  const [bankState, setBankState] = useState<BankVerificationState>({
    bankCode: "",
    accountNumber: "",
    verifiedName: null,
    confirmed: false,
  });
  const [savedBankVerified, setSavedBankVerified] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [resolvingBank, setResolvingBank] = useState(false);

  const fetchOwnerData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [ownerRes, bankRes] = await Promise.all([
        fetch(`/api/trees/${slug}/owner`, { cache: "no-store" }),
        fetch("/api/payouts/settings", { cache: "no-store" }),
      ]);
      if (!ownerRes.ok) {
        setLoadError(true);
        return;
      }
      const json: ExtendedOwnerPayload = await ownerRes.json();
      setData(json);
      setEditTitle(json.tree.title);
      if (bankRes.ok) {
        const b = await bankRes.json();
        const s = b.settings ?? b.bank ?? null;
        if (s) {
          const verified =
            typeof b.bankVerified === "boolean"
              ? b.bankVerified
              : isSavedAccountVerified(s);
          setSavedBankVerified(verified);
          setBankState({
            bankCode: s.bank_code || "",
            accountNumber: s.account_number || "",
            verifiedName: verified ? s.account_name : null,
            confirmed: verified,
          });
        }
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchOwnerData();
    });
  }, [fetchOwnerData]);

  async function handleCopyLink() {
    const url = `${window.location.origin}/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    showToast("Share link copied!", "success");
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDownloadSnapshot() {
    if (!treeContainerRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(treeContainerRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `${slug}-grove-tree.png`;
      link.href = dataUrl;
      link.click();
      showToast("Snapshot downloaded!", "success");
    } catch {
      showToast("Could not generate snapshot image.", "error");
    } finally {
      setDownloading(false);
    }
  }

  async function handleToggleHide(giftId: string, currentlyHidden: boolean) {
    const res = await fetch(`/api/trees/${slug}/owner`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gift_id: giftId, is_hidden: !currentlyHidden }),
    });
    if (res.ok) {
      showToast(currentlyHidden ? "Ornament visible again." : "Ornament hidden.", "info");
      await fetchOwnerData();
      onVisibilityChanged();
    }
  }

  async function handleToggleAmountsPublic() {
    if (!data) return;
    const next = !data.tree.is_amounts_public;
    const res = await fetch(`/api/trees/${slug}/owner`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_amounts_public: next }),
    });
    if (res.ok) {
      showToast(
        next ? "Gift amounts are now public." : "Gift amounts are now private.",
        "info"
      );
      await fetchOwnerData();
      onVisibilityChanged();
    }
  }

  async function handleToggleIncludeWishesOnShare() {
    if (!data) return;
    const next = !Boolean(data.tree.include_wishes_on_share);
    const res = await fetch(`/api/trees/${slug}/owner`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ include_wishes_on_share: next }),
    });
    if (res.ok) {
      showToast(
        next
          ? "Public wishes will appear on share cards."
          : "Wishes hidden from share cards.",
        "info"
      );
      await fetchOwnerData();
      onVisibilityChanged();
    }
  }

  async function handleToggleShowOnLeaderboard() {
    if (!data) return;
    const next = !(data.tree.show_on_leaderboard ?? true);
    const res = await fetch(`/api/trees/${slug}/owner`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ show_on_leaderboard: next }),
    });
    if (res.ok) {
      showToast(
        next
          ? "Your tree is visible on the Top Trees board."
          : "Your tree is hidden from the Top Trees board.",
        "info"
      );
      await fetchOwnerData();
      onVisibilityChanged();
    }
  }

  async function handleSaveTreeDetails(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const tRes = await fetch(`/api/trees/${slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTitle }),
      });

      if (tRes.ok) {
        showToast("Tree title updated.", "success");
        await fetchOwnerData();
        onVisibilityChanged();
      } else {
        showToast("Could not save title.", "error");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResolveAccount() {
    setBankError(null);
    if (!/^\d{10}$/.test(bankState.accountNumber)) {
      const msg = "Enter a 10-digit numeric account number first.";
      setBankError(msg);
      showToast(msg, "error");
      return;
    }
    setResolvingBank(true);
    try {
      const res = await fetch("/api/payouts/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bank_code: bankState.bankCode,
          account_number: bankState.accountNumber,
        }),
      });
      const json = await res.json();
      if (res.ok && json.account_name) {
        setBankState((prev) => ({
          ...prev,
          verifiedName: String(json.account_name),
          confirmed: false,
        }));
        showToast(`Resolved: ${json.account_name}`, "success");
      } else {
        const msg =
          json.error ||
          "We couldn't verify this account. Check the details and try again.";
        setBankError(msg);
        setBankState((prev) => ({ ...prev, verifiedName: null, confirmed: false }));
        showToast(msg, "error");
      }
    } catch {
      const msg = "We couldn't verify this account. Check the details and try again.";
      setBankError(msg);
      showToast(msg, "error");
    } finally {
      setResolvingBank(false);
    }
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    setBankError(null);
    if (!canSaveVerifiedBank(bankState)) {
      const msg = "Verify your account and confirm \"This is my account\" before saving.";
      setBankError(msg);
      showToast(msg, "error");
      return;
    }
    const bank = findNigerianBank(bankState.bankCode);
    setSavingBank(true);
    try {
      const res = await fetch("/api/payouts/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankCode: bankState.bankCode,
          bankName: bank?.name ?? bankState.bankCode,
          accountNumber: bankState.accountNumber,
          confirmed: true,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setSavedBankVerified(true);
        if (json.accountName) {
          setBankState((prev) => ({
            ...prev,
            verifiedName: String(json.accountName),
            confirmed: true,
          }));
        }
        showToast("Verified payout bank details saved.", "success");
      } else {
        const msg = json.error || "Could not save bank details.";
        setBankError(msg);
        showToast(msg, "error");
      }
    } finally {
      setSavingBank(false);
    }
  }

  async function handleRequestPayout() {
    if (!data?.tree.id) return;
    if (!savedBankVerified) {
      showToast("Verify and save your payout bank account first.", "error");
      return;
    }
    setPayoutLoading(true);
    try {
      const res = await fetch("/api/payouts/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treeId: data.tree.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not request payout.", "error");
      } else {
        showToast("Payout requested! Our team will process it shortly.", "success");
        await fetchOwnerData();
      }
    } finally {
      setPayoutLoading(false);
    }
  }

  async function handleEndTree() {
    const res = await fetch(`/api/trees/${slug}/owner`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast("Tree ended. Your history and payouts are kept.", "info");
      router.push("/dashboard");
      router.refresh();
    } else {
      showToast(json.error || "Could not end tree.", "error");
    }
  }

  if (loading) {
    return <OwnerPanelSkeleton onRetry={() => void fetchOwnerData()} />;
  }

  if (loadError) {
    return (
      <LoadErrorCard
        title="Could not load owner controls"
        message="We couldn't fetch your tree ledger and payout settings. Please try again."
        onRetry={() => void fetchOwnerData()}
      />
    );
  }

  if (!data) return null;

  const rawStats = data.summary ?? {
    totalRaisedKobo: data.totalRaisedKobo,
    totalFeesKobo: data.totalFeesKobo,
    availableBalanceKobo: data.availableBalanceKobo,
    totalBoxes: data.totalBoxes,
    giftCount: data.gifts.length,
  };
  const minPayoutKobo = data.summary?.minPayoutKobo ?? 50000;
  const stats = {
    ...rawStats,
    total_raised_kobo: rawStats.totalRaisedKobo ?? 0,
    total_fees_kobo: rawStats.totalFeesKobo ?? 0,
    available_balance_kobo: rawStats.availableBalanceKobo ?? 0,
    total_boxes:
      rawStats.totalBoxes ??
      data.gifts.reduce((acc, g) => acc + Number(g.quantity || 1), 0),
    confirmed_count: rawStats.giftCount ?? data.gifts.length,
  };
  const { gifts, payouts, tree } = data;

  return (
    <section
      aria-label="Tree owner controls"
      className="nb-card space-y-6 rounded-[20px] bg-white p-4 text-[#111] sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <span className="inline-block rounded-full border-[2px] border-[#111] bg-[#A8D8EA] px-3 py-0.5 text-xs font-bold uppercase">
            Owner Mode
          </span>
          <h2 className="mt-1 font-display text-2xl">Tree Ledger & Controls</h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={handleCopyLink}
            className="nb-btn inline-flex min-h-[44px] items-center justify-center bg-[#FFF6E5] px-3 text-xs font-bold sm:px-4"
          >
            {copied ? "Copied!" : "Copy Share Link"}
          </button>

          <button
            type="button"
            onClick={handleDownloadSnapshot}
            disabled={downloading}
            className="nb-btn inline-flex min-h-[44px] items-center justify-center bg-[#7BD389] px-3 text-xs font-bold sm:px-4"
          >
            {downloading ? "Exporting..." : "Download Snapshot"}
          </button>

          <button
            type="button"
            onClick={fetchOwnerData}
            className="nb-btn col-span-2 inline-flex min-h-[44px] items-center justify-center bg-white px-4 text-xs font-bold sm:col-span-1"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase text-[#111]/70">Boxes received</p>
          <p className="mt-1 font-body tabular-nums text-xl font-extrabold sm:text-2xl">
            {stats.total_boxes.toLocaleString()}
          </p>
        </div>
        <div className="min-w-0 rounded-[16px] border-[2px] border-[#111] bg-[#7BD389] p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase text-[#111]/80">Balance</p>
          <p className="mt-1 font-body tabular-nums text-xl font-extrabold sm:text-2xl">
            {formatNaira(stats.available_balance_kobo)}
          </p>
          <details className="mt-1.5 text-[11px] font-medium text-[#111]/85">
            <summary className="cursor-pointer font-bold underline decoration-dotted">
              How is this calculated?
            </summary>
            <p className="mt-1 leading-snug">
              Sum of what you receive per confirmed gift (amount paid minus platform fee) minus any pending or paid payouts.
            </p>
          </details>
        </div>
      </div>

      {/* Public Amounts Toggle */}
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
        <span className="text-sm font-bold">
          Show gift amounts publicly on ornaments
        </span>
        <input
          type="checkbox"
          checked={tree.is_amounts_public}
          onChange={handleToggleAmountsPublic}
          className="h-5 w-5 accent-[#12372A]"
        />
      </label>

      {/* Include Wishes on Share Cards Toggle (default off) */}
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
        <span className="text-sm font-bold">
          Include wishes on share cards
        </span>
        <input
          type="checkbox"
          checked={Boolean(tree.include_wishes_on_share)}
          onChange={handleToggleIncludeWishesOnShare}
          className="h-5 w-5 accent-[#12372A]"
        />
      </label>

      {/* Top Trees Leaderboard Visibility Toggle */}
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
        <span>
          <span className="block text-sm font-bold">
            Show my tree on the public Top Trees board
          </span>
          <span className="block text-xs font-medium text-[#111]/70">
            Displays your tree title and box count on the Top Trees board (never amounts).
          </span>
        </span>
        <input
          type="checkbox"
          checked={tree.show_on_leaderboard ?? true}
          onChange={handleToggleShowOnLeaderboard}
          className="h-5 w-5 shrink-0 accent-[#12372A]"
        />
      </label>

      {/* Bank / Payout Settings + Request Payout */}
      <div className="space-y-4 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl">Payout Bank Details</h3>
          <span
            className={`rounded-full border-[1.5px] border-[#111] px-2.5 py-0.5 text-[11px] font-bold uppercase ${
              savedBankVerified ? "bg-[#7BD389]" : "bg-[#FFE27A]"
            }`}
          >
            {savedBankVerified ? "Verified" : "Unverified"}
          </span>
        </div>

        <form onSubmit={handleSaveBank} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <BankSelect
            value={bankState.bankCode}
            onChange={(code) => {
              setBankError(null);
              setSavedBankVerified(false);
              setBankState((prev) => updateBankField(prev, { bankCode: code }));
            }}
          />

          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{10}"
              maxLength={10}
              value={bankState.accountNumber}
              onChange={(e) => {
                setBankError(null);
                setSavedBankVerified(false);
                setBankState((prev) =>
                  updateBankField(prev, { accountNumber: e.target.value })
                );
              }}
              placeholder="10-digit account number"
              aria-label="10-digit account number"
              className="nb-input min-w-0 flex-1 px-3 py-2.5 font-body tabular-nums text-sm font-bold"
            />
            <button
              type="button"
              onClick={handleResolveAccount}
              disabled={resolvingBank || !/^\d{10}$/.test(bankState.accountNumber)}
              className="shrink-0 rounded-[14px] border-[2px] border-[#111] bg-white px-3.5 text-xs font-bold disabled:opacity-50"
            >
              {resolvingBank ? "Checking..." : "Verify"}
            </button>
          </div>

          {bankError && (
            <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FF6B35]/20 px-3 py-2 text-xs font-bold sm:col-span-2">
              {bankError}
            </div>
          )}

          {bankState.verifiedName && (
            <div className="space-y-2 rounded-[14px] border-[2px] border-[#111] bg-white p-3 sm:col-span-2">
              <div className="text-xs font-bold uppercase text-[#111]/60">
                Resolved Account Name
              </div>
              <div className="font-body text-base font-extrabold text-[#12372A]">
                {bankState.verifiedName}
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={bankState.confirmed}
                  onChange={(e) =>
                    setBankState((prev) => ({ ...prev, confirmed: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#12372A]"
                />
                <span>This is my account</span>
              </label>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:flex-wrap">
            <button
              type="submit"
              disabled={savingBank || !canSaveVerifiedBank(bankState)}
              className="nb-btn min-h-[44px] w-full bg-white px-5 text-xs font-bold disabled:opacity-50 sm:w-auto"
            >
              {savingBank ? "Saving..." : "Save Bank Details"}
            </button>

            <button
              type="button"
              onClick={handleRequestPayout}
              disabled={
                payoutLoading ||
                !savedBankVerified ||
                stats.available_balance_kobo < minPayoutKobo
              }
              className="nb-btn min-h-[44px] w-full bg-[#FF6B35] px-5 text-xs font-bold text-[#111] disabled:opacity-50 sm:w-auto"
            >
              {payoutLoading
                ? "Requesting..."
                : `Request Payout (${formatNaira(stats.available_balance_kobo)})`}
            </button>
          </div>
          {stats.available_balance_kobo < minPayoutKobo && (
            <p className="text-xs font-medium text-[#111]/65 sm:col-span-2">
              Minimum payout is {formatNaira(minPayoutKobo)}.
            </p>
          )}
          {!savedBankVerified && (
            <p className="text-xs font-medium text-[#111]/65 sm:col-span-2">
              Verify and save your bank account before requesting a payout.
            </p>
          )}
        </form>
      </div>

      {/* Edit Title */}
      <form
        onSubmit={handleSaveTreeDetails}
        className="space-y-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4"
      >
        <h3 className="font-display text-xl">Edit Title</h3>
        <input
          type="text"
          required
          maxLength={60}
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          className="nb-input w-full px-3.5 py-2.5 text-sm font-bold"
        />
        <button
          type="submit"
          disabled={savingSettings}
          className="nb-btn min-h-[44px] bg-[#7BD389] px-5 text-xs font-bold text-[#111]"
        >
          {savingSettings ? "Saving..." : "Save Title"}
        </button>
      </form>

      {/* Gifts Table */}
      <div>
        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#111]/70">
          All Gifts ({gifts.length})
        </h3>
        {gifts.length === 0 ? (
          <p className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 text-sm font-medium">
            No gifts yet. Share your link to start growing!
          </p>
        ) : (
          <div className="space-y-2">
            {gifts.map((g) => {
              const boxValue = Number(g.amount_kobo || 0);
              const fee = Number(g.fee_kobo || 0);
              const paid = getGiftPaidKobo(g);
              const youReceive = getGiftOwnerReceivesKobo(g);
              return (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold">
                        {g.is_anonymous ? "Anonymous" : g.giver_name}
                      </span>
                      <span className="rounded-full border-[1.5px] border-[#111] bg-white px-2 py-0.5 font-body tabular-nums text-[11px] font-bold">
                        x{g.quantity || 1}
                      </span>
                      <span className="rounded-full border-[1.5px] border-[#111] bg-[#7BD389] px-2 py-0.5 font-body tabular-nums text-[11px] font-bold">
                        You receive {formatNaira(youReceive)}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-[#111]/65">
                        {g.status}
                      </span>
                    </div>
                    <p className="mt-0.5 font-body tabular-nums text-[11px] font-semibold text-[#111]/65">
                      Paid {formatNaira(paid)} · Box value {formatNaira(boxValue)} · Fee{" "}
                      {formatNaira(fee)} · You receive {formatNaira(youReceive)}
                    </p>
                    {g.message && (
                      <p className="mt-0.5 truncate text-xs text-[#111]/80">
                        &ldquo;{g.message}&rdquo;
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleHide(g.id, g.is_hidden)}
                    className="rounded-[12px] border-[2px] border-[#111] bg-white px-3 py-1.5 text-xs font-bold"
                  >
                    {g.is_hidden ? "Unhide" : "Hide"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payout History */}
      {payouts.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#111]/70">
              Payout Requests
            </h3>
            <p className="font-body tabular-nums text-[11px] font-semibold text-[#111]/65">
              Box value {formatNaira(stats.total_raised_kobo)} · Fees (paid by givers){" "}
              {formatNaira(stats.total_fees_kobo)} · You receive{" "}
              {formatNaira(stats.total_raised_kobo)}
            </p>
          </div>
          <div className="space-y-2">
            {payouts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-xs font-bold"
              >
                <span className="font-body tabular-nums">
                  {formatNaira(p.amount_kobo)}{" "}
                  <span className="font-medium text-[#111]/60">(net payout)</span>
                </span>
                <span className="rounded-full border-[1.5px] border-[#111] bg-[#E8B4A0] px-2.5 py-0.5 uppercase">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* End Tree */}
      <div className="border-t-[2px] border-[#111]/10 pt-4">
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-xs font-bold text-[#FF6B35] underline"
          >
            End this tree
          </button>
        ) : stats.available_balance_kobo > 0 ||
          payouts.some((p) => p.status === "pending") ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-[2px] border-[#111] bg-[#FFE27A] p-3">
            <span className="text-xs font-bold text-[#111]">
              Withdraw your balance first before ending this tree.
            </span>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="text-xs font-bold underline"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-[14px] border-[2px] border-[#FF6B35] bg-[#FF6B35]/10 p-3">
            <span className="text-xs font-bold">
              New gifts will stop. Your history and payouts are kept.
            </span>
            <button
              type="button"
              onClick={handleEndTree}
              className="rounded-[10px] border-[2px] border-[#111] bg-[#FF6B35] px-3 py-1 text-xs font-bold text-[#111]"
            >
              Yes, end tree
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="text-xs font-bold underline"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
