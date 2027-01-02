"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import type { ContributorNamePolicy, GiftTier, ItemIconId, PublicGift, TreeKind, TreeMode } from "@/lib/types";
import { formatNaira } from "@/lib/security";
import { OrnamentSvg } from "./OrnamentSvg";
import { GiftBoxSvg } from "./GiftBoxSvg";
import { ItemIcon } from "./ItemIcon";
import { TurnstileWidget } from "./TurnstileWidget";
import { triggerHaptic } from "@/lib/haptics";
import { PaymentBadge, usePaymentTestMode } from "./PaymentBadge";
import { getDefaultCtaForKind, normalizeQuickPicks, pluralize } from "@/lib/tree-config";
import { ButtonSpinner } from "./ui/skeleton";
import { DropGiftModalSkeleton } from "./ui/skeletons";

interface DropGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  treeSlug: string;
  treeId: string;
  recipientName?: string;
  kind?: TreeKind;
  mode?: TreeMode;
  boxPriceKobo?: number;
  maxBoxesPerGift?: number;
  platformFeePercent?: number;
  itemName?: string;
  itemIcon?: ItemIconId;
  quickPicks?: number[];
  allowCustomAmount?: boolean;
  askContributorName?: ContributorNamePolicy;
  ctaLabel?: string | null;
  thankYouMessage?: string | null;
  tiers: GiftTier[];
  loadingConfig?: boolean;
  initialQuantity?: number;
  initialUseCustomAmount?: boolean;
  isFundraiserEnded?: boolean;
  onDemoGiftConfirmed?: (gift: PublicGift) => void;
}

export function DropGiftModal({
  isOpen,
  onClose,
  treeSlug,
  treeId,
  recipientName,
  kind = "gift",
  mode = "boxes",
  boxPriceKobo = 100000,
  maxBoxesPerGift = 200,
  platformFeePercent = 4,
  itemName = "Gift box",
  itemIcon = "gift",
  quickPicks,
  allowCustomAmount = false,
  askContributorName = "optional",
  ctaLabel,
  thankYouMessage,
  tiers,
  loadingConfig = false,
  initialQuantity = 1,
  initialUseCustomAmount = false,
  isFundraiserEnded = false,
  onDemoGiftConfirmed,
}: DropGiftModalProps) {
  const router = useRouter();
  const tiersEnabled = process.env.NEXT_PUBLIC_TIERS_MODE_ENABLED === "true";
  const effectiveMode: TreeMode = tiersEnabled && mode === "tiers" ? "tiers" : "boxes";
  const [selectedTierId, setSelectedTierId] = useState<string>(tiers[0]?.id ?? "");
  const [quantity, setQuantity] = useState<number>(
    Math.max(1, Math.min(maxBoxesPerGift, initialQuantity))
  );
  const [useCustomAmount, setUseCustomAmount] = useState(
    Boolean(initialUseCustomAmount && allowCustomAmount)
  );
  const [customNaira, setCustomNaira] = useState<string>("2000");
  const [giverName, setGiverName] = useState("");
  const [email, setEmail] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isPublicSupporter, setIsPublicSupporter] = useState(false);
  const [message, setMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successGift, setSuccessGift] = useState<PublicGift | null>(null);
  const [vaState, setVaState] = useState<{
    reference: string;
    baseKobo: number;
    feeKobo: number;
    amountKobo: number;
    accountNumber: string;
    bankName: string;
    expiresAt: string;
  } | null>(null);
  const [vaExpired, setVaExpired] = useState(false);
  const [vaSecondsLeft, setVaSecondsLeft] = useState(0);
  const [copiedAcct, setCopiedAcct] = useState(false);
  const [copiedAmt, setCopiedAmt] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [checkingTransfer, setCheckingTransfer] = useState(false);
  const [transferCooldownSec, setTransferCooldownSec] = useState(0);
  const [transferFeedback, setTransferFeedback] = useState<{
    tone: "info" | "warning" | "error";
    text: string;
  } | null>(null);
  const [confirmedAmountKobo, setConfirmedAmountKobo] = useState<number | null>(null);

  const isTestMode = usePaymentTestMode();
  const selectedTier = tiers.find((t) => t.id === selectedTierId) ?? tiers[0];
  const effectiveBoxPriceKobo = Math.max(50000, Number(boxPriceKobo || 100000));
  const resolvedQuickPicks = normalizeQuickPicks(quickPicks, maxBoxesPerGift);
  const parsedCustomNaira = Math.max(0, Math.floor(Number(customNaira) || 0));
  const baseKobo =
    effectiveMode === "boxes"
      ? useCustomAmount && allowCustomAmount
        ? parsedCustomNaira * 100
        : effectiveBoxPriceKobo * quantity
      : selectedTier?.amount_kobo ?? 0;
  const feeKobo = Math.round((baseKobo * platformFeePercent) / 100);
  const totalChargeKobo = baseKobo + feeKobo;
  const modalHeading = ctaLabel?.trim() || getDefaultCtaForKind(kind);
  const itemNamePlural = pluralize(2, (itemName || "Gift box").trim()).toLowerCase();

  // Lock background page scroll while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  function handleClose() {
    setSuccessGift(null);
    setVaState(null);
    setVaExpired(false);
    setTransferFeedback(null);
    setCheckingTransfer(false);
    setTransferCooldownSec(0);
    setConfirmedAmountKobo(null);
    setError(null);
    onClose();
  }

  useEffect(() => {
    if (transferCooldownSec <= 0) return;
    const t = setTimeout(
      () => setTransferCooldownSec((c) => Math.max(0, c - 1)),
      1000
    );
    return () => clearTimeout(t);
  }, [transferCooldownSec]);

  const applyConfirmedTransfer = (paidKobo?: number) => {
    if (!vaState) return;
    triggerHaptic("giftSent");
    const confirmedGift: PublicGift = {
      id: vaState.reference,
      tree_id: treeId,
      tier_id: null,
      giver_name: isAnonymous ? "Anonymous" : giverName.trim() || "Friend",
      is_anonymous: isAnonymous,
      message: message.trim() || null,
      ornament_type:
        quantity >= 25
          ? "heart"
          : quantity >= 10
            ? "fruit"
            : quantity >= 2
              ? "lantern"
              : "leaf",
      quantity,
      slot_index: 0,
      is_hidden: false,
      created_at: new Date().toISOString(),
    };
    setConfirmedAmountKobo(paidKobo ?? vaState.amountKobo);
    setVaState(null);
    setTransferFeedback(null);
    setSuccessGift(confirmedGift);
    router.refresh();
  };

  async function handleCheckTransferNow() {
    if (!vaState || checkingTransfer || transferCooldownSec > 0) return;
    setCheckingTransfer(true);
    setTransferFeedback(null);
    try {
      const res = await fetch(
        `/api/gifts/status?ref=${encodeURIComponent(vaState.reference)}&check=1`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => ({}));
      if (json.status === "confirmed") {
        applyConfirmedTransfer(Number(json.amountKobo || vaState.amountKobo));
        return;
      }
      if (json.status === "underpaid") {
        setTransferFeedback({
          tone: "warning",
          text: "We received less than the amount required. The owner's team will review it.",
        });
        setTransferCooldownSec(10);
        return;
      }
      if (json.status === "expired" || json.status === "failed") {
        setVaExpired(true);
        return;
      }
      setTransferFeedback({
        tone: "info",
        text: "We haven't received it yet. Banks can take a minute. We're still checking automatically.",
      });
      setTransferCooldownSec(10);
    } catch {
      setTransferFeedback({
        tone: "info",
        text: "We haven't received it yet. Banks can take a minute. We're still checking automatically.",
      });
      setTransferCooldownSec(10);
    } finally {
      setCheckingTransfer(false);
    }
  }

  // Countdown + 5s status polling (stops on confirmed, expired, or after 30 minutes)
  useEffect(() => {
    if (!isOpen || !vaState || successGift || vaExpired) return;
    const pollStartedAt = Date.now();
    const MAX_POLL_MS = 30 * 60 * 1000;

    const updateClock = () => {
      const diffSec = Math.max(
        0,
        Math.floor((new Date(vaState.expiresAt).getTime() - Date.now()) / 1000)
      );
      setVaSecondsLeft(diffSec);
      if (diffSec === 0) setVaExpired(true);
    };
    updateClock();
    const clockId = setInterval(updateClock, 1000);

    const pollStatus = async () => {
      if (Date.now() - pollStartedAt >= MAX_POLL_MS) {
        clearInterval(pollId);
        return;
      }
      try {
        const res = await fetch(
          `/api/gifts/status?ref=${encodeURIComponent(vaState.reference)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (json.status === "confirmed") {
          triggerHaptic("giftSent");
          const confirmedGift: PublicGift = {
            id: vaState.reference,
            tree_id: treeId,
            tier_id: null,
            giver_name: isAnonymous ? "Anonymous" : giverName.trim() || "Friend",
            is_anonymous: isAnonymous,
            message: message.trim() || null,
            ornament_type:
              quantity >= 25
                ? "heart"
                : quantity >= 10
                  ? "fruit"
                  : quantity >= 2
                    ? "lantern"
                    : "leaf",
            quantity,
            slot_index: 0,
            is_hidden: false,
            created_at: new Date().toISOString(),
          };
          setConfirmedAmountKobo(Number(json.amountKobo || vaState.amountKobo));
          setVaState(null);
          setTransferFeedback(null);
          setSuccessGift(confirmedGift);
          router.refresh();
        } else if (json.status === "underpaid") {
          setTransferFeedback({
            tone: "warning",
            text: "We received less than the amount required. The owner's team will review it.",
          });
        } else if (json.status === "expired" || json.status === "failed") {
          setVaExpired(true);
        }
      } catch {
        // Ignore transient poll error
      }
    };

    const pollId = setInterval(() => void pollStatus(), 5000);
    return () => {
      clearInterval(clockId);
      clearInterval(pollId);
    };
  }, [
    isOpen,
    vaState,
    vaExpired,
    successGift,
    treeId,
    isAnonymous,
    giverName,
    message,
    quantity,
    router,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "tiers" && !selectedTier) return;
    setError(null);

    if (!isAnonymous && askContributorName === "required" && !giverName.trim()) {
      triggerHaptic("error");
      setError("Please enter your name or choose to send anonymously.");
      return;
    }

    if (useCustomAmount && allowCustomAmount && parsedCustomNaira < 500) {
      triggerHaptic("error");
      setError("Custom amount must be at least ₦500.");
      return;
    }

    if (treeSlug === "demo" && onDemoGiftConfirmed) {
      const demoGift: PublicGift = {
        id: `demo-${Date.now()}`,
        tree_id: treeId,
        tier_id: mode === "tiers" ? selectedTier?.id ?? null : null,
        giver_name: isAnonymous ? "Anonymous" : giverName.trim(),
        is_anonymous: isAnonymous,
        message: message.trim() || null,
        ornament_type:
          mode === "boxes"
            ? quantity >= 25
              ? "heart"
              : quantity >= 10
                ? "fruit"
                : quantity >= 2
                  ? "lantern"
                  : "leaf"
            : selectedTier?.ornament_type ?? "leaf",
        quantity: mode === "boxes" ? quantity : 1,
        slot_index: Math.floor(Math.random() * 14) + 6,
        is_hidden: false,
        created_at: new Date().toISOString(),
        amount_kobo: baseKobo,
      };
      onDemoGiftConfirmed(demoGift);
      setGiverName("");
      setMessage("");
      setSuccessGift(demoGift);
      return;
    }

    setLoading(true);
    triggerHaptic("giftSent");
    try {
      const res = await fetch("/api/gifts/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          treeId,
          tierId: effectiveMode === "tiers" ? selectedTier?.id : undefined,
          quantity:
            effectiveMode === "boxes" && !(useCustomAmount && allowCustomAmount)
              ? quantity
              : undefined,
          customAmountNaira:
            effectiveMode === "boxes" && useCustomAmount && allowCustomAmount
              ? parsedCustomNaira
              : undefined,
          giverName: isAnonymous ? "Anonymous" : giverName.trim() || undefined,
          isAnonymous,
          isPublicSupporter: !isAnonymous && isPublicSupporter,
          message: message.trim() || undefined,
          giverEmail: email.trim() || undefined,
          turnstileToken: turnstileToken || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        triggerHaptic("error");
        setTurnstileResetKey((k) => k + 1);
        setError(data.error || "Could not start checkout. Please try again.");
        setLoading(false);
        return;
      }

      if (data.mode === "virtual_account" && data.accountNumber) {
        setTurnstileResetKey((k) => k + 1);
        setVaExpired(false);
        setVaState({
          reference: String(data.reference),
          baseKobo: Number(data.baseKobo ?? baseKobo),
          feeKobo: Number(data.feeKobo ?? feeKobo),
          amountKobo: Number(data.amountKobo),
          accountNumber: String(data.accountNumber),
          bankName: String(data.bankName),
          expiresAt: String(data.expiresAt),
        });
        setLoading(false);
      } else if (data.authorizationUrl) {
        setTurnstileResetKey((k) => k + 1);
        window.location.href = data.authorizationUrl;
      } else {
        setTurnstileResetKey((k) => k + 1);
        setError("Missing checkout URL.");
        setLoading(false);
      }
    } catch {
      setTurnstileResetKey((k) => k + 1);
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#111]/60 p-0 sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="drop-gift-title"
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[20px] border-[2px] border-[#111] bg-white text-[#111] shadow-[4px_4px_0_#111] sm:rounded-[20px]"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#111]/10 px-6 pb-4 pt-6 sm:px-7 sm:pt-7">
              <div>
                <h2 id="drop-gift-title" className="font-display text-2xl">
                  {successGift
                    ? "Contribution received"
                    : vaState
                      ? "Pay by bank transfer"
                      : modalHeading}
                </h2>
                {!successGift && !vaState && (
                  <p className="mt-1 text-sm text-[#111]/70">
                    No login needed. Your name and note are sent with your contribution.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close gift modal"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-[2px] border-[#111] bg-white text-[#111] hover:bg-[#FFF6E5]"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3 3 L13 13 M13 3 L3 13"
                    stroke="#111"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {isFundraiserEnded && !successGift && !vaState ? (
              <div className="px-6 py-8 text-center sm:px-7">
                <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFE27A] p-5 text-sm font-bold text-[#111]">
                  This fundraiser has ended.
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  className="nb-btn mt-4 min-h-[48px] w-full bg-white px-5 text-sm font-bold text-[#111]"
                >
                  Close
                </button>
              </div>
            ) : loadingConfig ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="scroll-neat min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7">
                  <DropGiftModalSkeleton />
                </div>
                <div className="shrink-0 space-y-2.5 border-t border-[#111]/15 bg-white px-6 py-4 sm:px-7">
                  <button
                    type="button"
                    disabled
                    className="nb-btn flex min-h-[54px] w-full items-center justify-center gap-2 bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111]"
                  >
                    <ButtonSpinner />
                    <span>Loading...</span>
                  </button>
                </div>
              </div>
            ) : vaState ? (
              <div className="scroll-neat min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7">
                <p className="text-sm font-bold text-[#111]/80">
                  Pay by bank transfer. Transfer exactly this amount. Payments by VelvPay.
                </p>

                <div className="rounded-[18px] border-[2px] border-[#111] bg-[#FFF6E5] p-5 text-center shadow-[3px_3px_0_#111]">
                  <div className="text-xs font-bold uppercase text-[#111]/65">
                    Transfer exact amount
                  </div>
                  <div className="mt-1 font-display text-4xl text-[#12372A] tabular-nums">
                    {formatNaira(vaState.amountKobo)}
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-[#111]/75 tabular-nums">
                    {formatNaira(vaState.baseKobo)} + {formatNaira(vaState.feeKobo)} fee ={" "}
                    {formatNaira(vaState.amountKobo)}
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#D9381E] tabular-nums">
                    Send exactly {formatNaira(vaState.amountKobo)}. A different amount can delay your gift.
                  </p>
                </div>

                <div className="space-y-3 rounded-[18px] border-[2px] border-[#111] bg-white p-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-[#111]/60">
                      Bank Name
                    </div>
                    <div className="text-base font-extrabold text-[#111]">
                      {vaState.bankName}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#111]/15 pt-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-[#111]/60">
                        Account Number
                      </div>
                      <div className="font-body text-2xl font-extrabold tracking-wider text-[#111] tabular-nums">
                        {vaState.accountNumber}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(vaState.accountNumber);
                          setCopiedAcct(true);
                          setTimeout(() => setCopiedAcct(false), 2000);
                        }}
                        className="nb-btn min-h-[44px] bg-[#FFE27A] px-4 text-xs font-bold text-[#111]"
                      >
                        {copiedAcct ? "Copied!" : "Copy account number"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            String(Math.round(vaState.amountKobo / 100))
                          );
                          setCopiedAmt(true);
                          setTimeout(() => setCopiedAmt(false), 2000);
                        }}
                        className="nb-btn min-h-[44px] bg-white px-4 text-xs font-bold text-[#111]"
                      >
                        {copiedAmt ? "Copied!" : "Copy amount"}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#111]/15 pt-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold uppercase text-[#111]/60">
                        Gift Reference
                      </div>
                      <div className="truncate font-body text-xs font-extrabold text-[#111] tabular-nums">
                        {vaState.reference}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(vaState.reference);
                        setCopiedRef(true);
                        setTimeout(() => setCopiedRef(false), 2000);
                      }}
                      className="nb-btn min-h-[40px] shrink-0 bg-white px-3 text-xs font-bold text-[#111]"
                    >
                      {copiedRef ? "Copied!" : "Copy ref"}
                    </button>
                  </div>
                </div>

                <p className="text-xs font-medium text-[#111]/75">
                  Sent a different amount or something went wrong? Email{" "}
                  <a
                    href="mailto:grovenigeria@gmail.com"
                    className="font-bold underline"
                  >
                    grovenigeria@gmail.com
                  </a>{" "}
                  with this reference and your receipt.
                </p>

                {vaExpired ? (
                  <div className="space-y-3 rounded-[16px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-4 text-center">
                    <p className="text-sm font-bold text-[#111]">
                      This account has expired. Please start again.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setVaState(null);
                        setVaExpired(false);
                        setTransferFeedback(null);
                      }}
                      className="nb-btn min-h-[44px] bg-[#FF6B35] px-5 text-sm font-bold text-[#111]"
                    >
                      Start again
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-[14px] border-[2px] border-[#111] bg-[#7BD389]/35 px-4 py-3 text-xs font-bold">
                      <span>Waiting for your transfer…</span>
                      <span className="tabular-nums">
                        {Math.floor(vaSecondsLeft / 60)}:
                        {String(vaSecondsLeft % 60).padStart(2, "0")}
                      </span>
                    </div>

                    {transferFeedback && (
                      <div
                        role="status"
                        className={`rounded-[14px] border-[2px] border-[#111] px-4 py-3 text-xs font-bold ${
                          transferFeedback.tone === "warning"
                            ? "bg-[#FFE27A] text-[#111]"
                            : "bg-[#FFF6E5] text-[#111]"
                        }`}
                      >
                        {transferFeedback.text}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={checkingTransfer || transferCooldownSec > 0}
                      onClick={() => void handleCheckTransferNow()}
                      className="nb-btn flex min-h-[52px] w-full items-center justify-center gap-2 bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111] disabled:opacity-60"
                    >
                      {checkingTransfer ? (
                        <>
                          <ButtonSpinner />
                          <span>Checking your payment...</span>
                        </>
                      ) : transferCooldownSec > 0 ? (
                        <span>
                          I&apos;ve made the transfer ({transferCooldownSec}s)
                        </span>
                      ) : (
                        <span>I&apos;ve made the transfer</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : successGift ? (
              <div className="scroll-neat min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-6 text-center sm:px-7">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-[2px] border-[#111] bg-[#7BD389] text-[#12372A] shadow-[3px_3px_0_#111]">
                  <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl text-[#12372A]">
                    Payment received
                  </h3>
                  <p className="font-display text-xl text-[#111] tabular-nums">
                    {formatNaira(confirmedAmountKobo ?? totalChargeKobo)}
                  </p>
                  <p className="text-sm font-bold text-[#111]">
                    Your gift has been sent to {recipientName || "this tree"}.
                  </p>
                  {thankYouMessage?.trim() && (
                    <p className="pt-1 text-xs text-[#111]/75">
                      {thankYouMessage.trim()}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  className="nb-btn min-h-[52px] w-full bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="scroll-neat min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7">
                {isTestMode && (
                  <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FFE27A] px-3.5 py-2 text-xs font-bold text-[#111]">
                    TEST MODE — Payments use sandbox/test mode and no real money is charged.
                  </div>
                )}
                {effectiveMode === "boxes" ? (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="inline-flex items-center gap-1.5 text-sm font-bold">
                        <ItemIcon icon={itemIcon} className="h-4 w-4 text-[#12372A]" />
                        <span>How many {itemNamePlural}?</span>
                      </label>
                      <span className="text-xs font-semibold text-[#111]/70 tabular-nums">
                        {formatNaira(effectiveBoxPriceKobo)} / unit
                      </span>
                    </div>

                    {allowCustomAmount && (
                      <div className="mb-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setUseCustomAmount(false)}
                          className={`min-h-[38px] flex-1 rounded-[10px] border-[2px] border-[#111] px-3 text-xs font-bold cursor-pointer ${
                            !useCustomAmount ? "bg-[#7BD389] text-[#111]" : "bg-white text-[#111]/75"
                          }`}
                        >
                          Quick units
                        </button>
                        <button
                          type="button"
                          onClick={() => setUseCustomAmount(true)}
                          className={`min-h-[38px] flex-1 rounded-[10px] border-[2px] border-[#111] px-3 text-xs font-bold cursor-pointer ${
                            useCustomAmount ? "bg-[#7BD389] text-[#111]" : "bg-white text-[#111]/75"
                          }`}
                        >
                          Custom amount
                        </button>
                      </div>
                    )}

                    {useCustomAmount && allowCustomAmount ? (
                      <div className="rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-3.5">
                        <label
                          htmlFor="custom-amount-naira"
                          className="mb-1.5 block text-xs font-bold uppercase text-[#111]/70"
                        >
                          Enter amount (₦, min ₦500)
                        </label>
                        <input
                          id="custom-amount-naira"
                          type="number"
                          min={500}
                          step={100}
                          value={customNaira}
                          onChange={(e) => setCustomNaira(e.target.value)}
                          className="w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2.5 font-display text-2xl tabular-nums focus:outline-none"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-4 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-3">
                          <GiftBoxSvg quantity={quantity} size={56} />
                          <div className="flex flex-1 items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                              aria-label="Decrease quantity"
                              className="flex h-11 w-11 items-center justify-center rounded-[12px] border-[2px] border-[#111] bg-white text-xl font-bold"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={maxBoxesPerGift}
                              value={quantity}
                              onChange={(e) => {
                                const val = Math.max(
                                  1,
                                  Math.min(maxBoxesPerGift, Number(e.target.value) || 1)
                                );
                                setQuantity(val);
                              }}
                              className="w-16 bg-transparent text-center font-display text-2xl tabular-nums focus:outline-none"
                              aria-label="Number of units"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setQuantity((q) => Math.min(maxBoxesPerGift, q + 1))
                              }
                              aria-label="Increase quantity"
                              className="flex h-11 w-11 items-center justify-center rounded-[12px] border-[2px] border-[#111] bg-white text-xl font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {resolvedQuickPicks.map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setQuantity(n)}
                              className={`rounded-[12px] border-[2px] border-[#111] px-3 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                                quantity === n
                                  ? "bg-[#FF6B35] text-[#111]"
                                  : "bg-white text-[#111] hover:bg-[#FFF6E5]"
                              }`}
                            >
                              ×{n} ({formatNaira(n * effectiveBoxPriceKobo)})
                            </button>
                          ))}
                        </div>
                        <p className="mt-2 text-xs font-bold text-[#12372A] tabular-nums">
                          Selected: {quantity} × {itemName} = {formatNaira(baseKobo)}
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      Choose an ornament
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {tiers.map((tier) => {
                        const active = tier.id === selectedTier?.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => setSelectedTierId(tier.id)}
                            className={`flex items-center gap-3 rounded-[16px] border-[2px] p-3 text-left transition-colors ${
                              active
                                ? "border-[#FF6B35] bg-[#FF6B35]/10"
                                : "border-[#111]/20 bg-white hover:border-[#111]"
                            }`}
                          >
                            <OrnamentSvg type={tier.ornament_type} size={34} />
                            <div>
                              <div className="text-sm font-bold">{tier.label}</div>
                              <div className="text-xs font-semibold text-[#111]/75 tabular-nums">
                                {formatNaira(tier.amount_kobo)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="gift-name" className="text-sm font-bold">
                      Your name {askContributorName === "optional" ? "(optional)" : ""}
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111]/80">
                      <input
                        type="checkbox"
                        checked={isAnonymous}
                        onChange={(e) => {
                          setIsAnonymous(e.target.checked);
                          if (e.target.checked) setIsPublicSupporter(false);
                        }}
                        className="h-4 w-4 accent-[#FF6B35]"
                      />
                      Send anonymously
                    </label>
                  </div>
                  <input
                    id="gift-name"
                    type="text"
                    maxLength={40}
                    disabled={isAnonymous}
                    value={isAnonymous ? "Anonymous" : giverName}
                    onChange={(e) => setGiverName(e.target.value)}
                    placeholder="e.g. Tunde"
                    className="w-full rounded-[14px] border-[2px] border-[#111]/25 bg-white px-3.5 py-2.5 text-base focus:border-[#111] focus:outline-none disabled:bg-[#FFF6E5]"
                  />
                  {!isAnonymous && (
                    <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111]/75">
                      <input
                        type="checkbox"
                        checked={isPublicSupporter}
                        onChange={(e) => setIsPublicSupporter(e.target.checked)}
                        className="h-4 w-4 accent-[#12372A]"
                      />
                      <span>Show my name publicly (if owner enables public wall)</span>
                    </label>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="gift-wish" className="text-sm font-bold">
                      Your wish (optional)
                    </label>
                    <span className="text-xs text-[#111]/55">{message.length}/180</span>
                  </div>
                  <textarea
                    id="gift-wish"
                    rows={3}
                    maxLength={180}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write a short note to hang on the tree..."
                    className="w-full rounded-[14px] border-[2px] border-[#111]/25 bg-white px-3.5 py-2.5 text-base focus:border-[#111] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="gift-email" className="mb-1.5 block text-sm font-bold">
                    Email for your receipt (optional)
                  </label>
                  <input
                    id="gift-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-[14px] border-[2px] border-[#111]/25 bg-white px-3.5 py-2.5 text-base focus:border-[#111] focus:outline-none"
                  />
                </div>

                {/* Clear amount and fee breakdown */}
                <div className="space-y-2 rounded-[16px] border-[2px] border-[#111]/15 bg-[#FFF6E5] p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span>
                      {effectiveMode === "boxes"
                        ? useCustomAmount && allowCustomAmount
                          ? "Custom contribution"
                          : `${quantity} × ${formatNaira(effectiveBoxPriceKobo)}`
                        : "Contribution amount"}
                    </span>
                    <span className="font-semibold tabular-nums">{formatNaira(baseKobo)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-[#111]/75">
                    <span>{`Platform fee (${platformFeePercent}%)`}</span>
                    <span className="tabular-nums">{formatNaira(feeKobo)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#111]/15 pt-2 text-base font-bold">
                    <span>Total to pay</span>
                    <span className="tabular-nums">{formatNaira(totalChargeKobo)}</span>
                  </div>
                </div>

                <TurnstileWidget
                  onVerify={(token) => {
                    setTurnstileToken(token);
                    if (token) setError(null);
                  }}
                  onExpire={() => setError("Security check expired, please try again.")}
                  onError={() => setError("Security check expired, please try again.")}
                  size="flexible"
                  resetKey={turnstileResetKey}
                />

                {error && (
                  <div className="rounded-[14px] border-[2px] border-[#FF6B35] bg-[#FF6B35]/10 p-3 text-sm font-semibold text-[#111]">
                    {error}
                  </div>
                )}
                </div>

                <div className="shrink-0 space-y-2.5 border-t border-[#111]/15 bg-white px-6 py-4 sm:px-7">
                  <button
                    type="submit"
                    disabled={loading}
                    className="nb-btn flex min-h-[54px] w-full items-center justify-center gap-2 bg-[#FF6B35] px-5 py-3 text-base font-bold text-[#111]"
                  >
                    {loading && <ButtonSpinner />}
                    <span>
                      {loading ? "Starting checkout..." : `Pay ${formatNaira(totalChargeKobo)}`}
                    </span>
                  </button>

                  <div className="flex justify-center">
                    <PaymentBadge tone="light" />
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
