"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import type { GiftTier, OrnamentType, OwnerTreePayload } from "@/lib/types";
import { formatNaira } from "@/lib/security";
import { useToast } from "./ToastProvider";
import { OrnamentSvg } from "./OrnamentSvg";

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
  };
}

const NIGERIAN_BANKS = [
  { code: "058", name: "GTBank" },
  { code: "044", name: "Access Bank" },
  { code: "057", name: "Zenith Bank" },
  { code: "011", name: "First Bank" },
  { code: "033", name: "UBA" },
  { code: "50211", name: "Kuda Bank" },
  { code: "999992", name: "OPay" },
  { code: "999991", name: "PalmPay" },
];

export function OwnerPanel({
  slug,
  treeContainerRef,
  onVisibilityChanged,
}: OwnerPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState<ExtendedOwnerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Edit title & tiers state
  const [editTitle, setEditTitle] = useState("");
  const [editTiers, setEditTiers] = useState<
    Array<{ label: string; amount_naira: number; ornament_type: OrnamentType }>
  >([]);

  // Bank settings state
  const [bankCode, setBankCode] = useState("058");
  const [bankName, setBankName] = useState("GTBank");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [resolvingBank, setResolvingBank] = useState(false);

  const fetchOwnerData = useCallback(async () => {
    setLoading(true);
    try {
      const [ownerRes, bankRes] = await Promise.all([
        fetch(`/api/trees/${slug}/owner`, { cache: "no-store" }),
        fetch("/api/payouts/settings", { cache: "no-store" }),
      ]);
      if (ownerRes.ok) {
        const json: ExtendedOwnerPayload = await ownerRes.json();
        setData(json);
        setEditTitle(json.tree.title);
        setEditTiers(
          (json.tiers ?? []).map((t) => ({
            label: t.label,
            amount_naira: Math.round(t.amount_kobo / 100),
            ornament_type: t.ornament_type,
          }))
        );
      }
      if (bankRes.ok) {
        const b = await bankRes.json();
        if (b.bank?.bank_code) setBankCode(b.bank.bank_code);
        if (b.bank?.bank_name) setBankName(b.bank.bank_name);
        if (b.bank?.account_number) setAccountNumber(b.bank.account_number);
        if (b.bank?.account_name) setAccountName(b.bank.account_name);
      }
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

  async function handleSaveTreeDetails(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const [tRes, tierRes] = await Promise.all([
        fetch(`/api/trees/${slug}/owner`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: editTitle }),
        }),
        fetch(`/api/trees/${slug}/owner`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tiers: editTiers }),
        }),
      ]);

      if (tRes.ok && tierRes.ok) {
        showToast("Tree title & tiers updated.", "success");
        await fetchOwnerData();
        onVisibilityChanged();
      } else {
        showToast("Could not save changes.", "error");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResolveAccount() {
    if (!/^\d{10}$/.test(accountNumber)) {
      showToast("Enter a 10-digit account number first.", "error");
      return;
    }
    setResolvingBank(true);
    try {
      const res = await fetch("/api/payouts/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bank_code: bankCode, account_number: accountNumber }),
      });
      const json = await res.json();
      if (res.ok && json.account_name) {
        setAccountName(json.account_name);
        showToast(`Verified: ${json.account_name}`, "success");
      } else {
        showToast(json.error || "Could not verify account.", "error");
      }
    } finally {
      setResolvingBank(false);
    }
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/payouts/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bank_code: bankCode,
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showToast("Payout bank details saved.", "success");
    } else {
      showToast(json.error || "Could not save bank details.", "error");
    }
  }

  async function handleRequestPayout() {
    setPayoutLoading(true);
    try {
      const res = await fetch("/api/payouts/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tree_slug: slug }),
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

  async function handleDeleteTree() {
    const res = await fetch(`/api/trees/${slug}/owner`, { method: "DELETE" });
    if (res.ok) {
      showToast("Tree deleted.", "info");
      router.push("/dashboard");
      router.refresh();
    } else {
      showToast("Could not delete tree.", "error");
    }
  }

  if (loading) {
    return (
      <section className="nb-card rounded-[20px] bg-white p-6">
        <div className="h-6 w-48 animate-pulse rounded bg-[#FFF6E5]" />
      </section>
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
  const stats = {
    ...rawStats,
    total_raised_kobo: rawStats.totalRaisedKobo ?? 0,
    total_fees_kobo: rawStats.totalFeesKobo ?? 0,
    available_balance_kobo: rawStats.availableBalanceKobo ?? 0,
    confirmed_count: rawStats.giftCount ?? data.gifts.length,
  };
  const { gifts, payouts, tree } = data;

  return (
    <section
      aria-label="Tree owner controls"
      className="nb-card space-y-6 rounded-[20px] bg-white p-5 text-[#111] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full border-[2px] border-[#111] bg-[#A8D8EA] px-3 py-0.5 text-xs font-bold uppercase">
            Owner Mode
          </span>
          <h2 className="mt-1 font-display text-2xl">Tree Ledger & Controls</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="nb-btn inline-flex min-h-[44px] items-center bg-[#FFF6E5] px-4 text-xs font-bold"
          >
            {copied ? "Copied!" : "Copy Share Link"}
          </button>

          <button
            type="button"
            onClick={handleDownloadSnapshot}
            disabled={downloading}
            className="nb-btn inline-flex min-h-[44px] items-center bg-[#7BD389] px-4 text-xs font-bold"
          >
            {downloading ? "Exporting..." : "Download Snapshot"}
          </button>

          <button
            type="button"
            onClick={fetchOwnerData}
            className="nb-btn inline-flex min-h-[44px] items-center bg-white px-4 text-xs font-bold"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-3">
          <p className="text-[11px] font-bold uppercase text-[#111]/70">Total Raised</p>
          <p className="mt-1 font-body tabular-nums text-xl font-extrabold">
            {formatNaira(stats.total_raised_kobo)}
          </p>
        </div>
        <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-3">
          <p className="text-[11px] font-bold uppercase text-[#111]/70">Platform Fees</p>
          <p className="mt-1 font-body tabular-nums text-xl font-extrabold">
            {formatNaira(stats.total_fees_kobo)}
          </p>
        </div>
        <div className="rounded-[16px] border-[2px] border-[#111] bg-[#7BD389] p-3">
          <p className="text-[11px] font-bold uppercase text-[#111]/80">Available</p>
          <p className="mt-1 font-body tabular-nums text-xl font-extrabold">
            {formatNaira(stats.available_balance_kobo)}
          </p>
        </div>
        <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-3">
          <p className="text-[11px] font-bold uppercase text-[#111]/70">Confirmed Gifts</p>
          <p className="mt-1 font-body tabular-nums text-xl font-extrabold">
            {stats.confirmed_count}
          </p>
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

      {/* Bank / Payout Settings + Request Payout */}
      <div className="space-y-4 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4">
        <h3 className="font-display text-xl">Payout Bank Details</h3>
        <form onSubmit={handleSaveBank} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={bankCode}
            onChange={(e) => {
              const code = e.target.value;
              setBankCode(code);
              const found = NIGERIAN_BANKS.find((b) => b.code === code);
              if (found) setBankName(found.name);
            }}
            className="nb-input px-3 py-2.5 text-sm font-bold"
          >
            {NIGERIAN_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={10}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
              placeholder="10-digit account number"
              className="nb-input min-w-0 flex-1 px-3 py-2.5 font-body tabular-nums text-sm font-bold"
            />
            <button
              type="button"
              onClick={handleResolveAccount}
              disabled={resolvingBank}
              className="rounded-[14px] border-[2px] border-[#111] bg-white px-3 text-xs font-bold"
            >
              {resolvingBank ? "..." : "Verify"}
            </button>
          </div>

          <input
            type="text"
            required
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="Account holder name"
            className="nb-input px-3 py-2.5 text-sm font-bold sm:col-span-2"
          />

          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button
              type="submit"
              className="nb-btn min-h-[44px] bg-white px-5 text-xs font-bold"
            >
              Save Bank Details
            </button>

            <button
              type="button"
              onClick={handleRequestPayout}
              disabled={payoutLoading || stats.available_balance_kobo < 100000}
              className="nb-btn min-h-[44px] bg-[#FF6B35] px-5 text-xs font-bold text-[#111]"
            >
              {payoutLoading
                ? "Requesting..."
                : `Request Payout (${formatNaira(stats.available_balance_kobo)})`}
            </button>
          </div>
        </form>
      </div>

      {/* Edit Title & Tiers */}
      <form
        onSubmit={handleSaveTreeDetails}
        className="space-y-3 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4"
      >
        <h3 className="font-display text-xl">Edit Title & Tiers</h3>
        <input
          type="text"
          required
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          className="nb-input w-full px-3.5 py-2.5 text-sm font-bold"
        />
        <div className="space-y-2">
          {editTiers.map((t, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2">
              <OrnamentSvg type={t.ornament_type} size={28} />
              <input
                type="text"
                required
                value={t.label}
                onChange={(e) =>
                  setEditTiers((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, label: e.target.value } : item
                    )
                  )
                }
                className="nb-input min-w-[90px] flex-1 px-2.5 py-1.5 text-xs font-bold"
              />
              <input
                type="number"
                required
                min={100}
                step={100}
                value={t.amount_naira}
                onChange={(e) =>
                  setEditTiers((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, amount_naira: Number(e.target.value) } : item
                    )
                  )
                }
                className="nb-input w-24 px-2.5 py-1.5 font-body tabular-nums text-xs font-bold"
              />
              <select
                value={t.ornament_type}
                onChange={(e) =>
                  setEditTiers((prev) =>
                    prev.map((item, i) =>
                      i === idx
                        ? { ...item, ornament_type: e.target.value as OrnamentType }
                        : item
                    )
                  )
                }
                className="nb-input px-2 py-1.5 text-xs font-bold"
              >
                <option value="leaf">Leaf</option>
                <option value="lantern">Lantern</option>
                <option value="fruit">Fruit</option>
                <option value="heart">Heart</option>
              </select>
            </div>
          ))}
        </div>
        <button
          type="submit"
          disabled={savingSettings}
          className="nb-btn min-h-[44px] bg-[#7BD389] px-5 text-xs font-bold text-[#111]"
        >
          {savingSettings ? "Saving..." : "Save Title & Tiers"}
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
            {gifts.map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold">
                      {g.is_anonymous ? "Anonymous" : g.giver_name}
                    </span>
                    <span className="rounded-full border-[1.5px] border-[#111] bg-[#7BD389] px-2 py-0.5 font-body tabular-nums text-[11px] font-bold">
                      {formatNaira(g.amount_kobo)}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-[#111]/65">
                      {g.status}
                    </span>
                  </div>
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
            ))}
          </div>
        )}
      </div>

      {/* Payout History */}
      {payouts.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#111]/70">
            Payout Requests
          </h3>
          <div className="space-y-2">
            {payouts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-xs font-bold"
              >
                <span className="font-body tabular-nums">{formatNaira(p.amount_kobo)}</span>
                <span className="rounded-full border-[1.5px] border-[#111] bg-[#E8B4A0] px-2.5 py-0.5 uppercase">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Delete Tree */}
      <div className="border-t-[2px] border-[#111]/10 pt-4">
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-xs font-bold text-[#FF6B35] underline"
          >
            Delete this tree
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-[14px] border-[2px] border-[#FF6B35] bg-[#FF6B35]/10 p-3">
            <span className="text-xs font-bold">
              Delete /{slug} permanently?
            </span>
            <button
              type="button"
              onClick={handleDeleteTree}
              className="rounded-[10px] border-[2px] border-[#111] bg-[#FF6B35] px-3 py-1 text-xs font-bold text-[#111]"
            >
              Yes, delete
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
