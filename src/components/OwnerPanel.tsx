"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import { CheckCircle2, Copy, Download, Eye, EyeOff } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { ContributorNamePolicy, ItemIconId, OwnerTreePayload, TreeKind } from "@/lib/types";
import { formatNaira } from "@/lib/security";
import { getPublicBaseUrl } from "@/lib/public-url";
import { getGiftOwnerReceivesKobo, getGiftPaidKobo } from "@/lib/owner-balance";
import {
  canSaveVerifiedBank,
  isSavedAccountVerified,
  updateBankField,
  type BankVerificationState,
} from "@/lib/bank-resolver";
import { findNigerianBank } from "@/lib/nigerian-banks";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-fetch";
import {
  handleClientAuthFailure,
  logAuthRedirectDecision,
} from "@/lib/auth-session";
import { formatTreeCountLabel, SAFE_ITEM_ICONS, TREE_KINDS } from "@/lib/tree-config";
import { buildCsv } from "@/lib/csv";
import { ItemIcon } from "./ItemIcon";
import { BankSelect } from "./ui/bank-select";
import { MediaUploadField } from "./ui/media-upload-field";
import { useToast } from "./ToastProvider";
import { ButtonSpinner, useDelayedPending } from "./ui/skeleton";
import { ErrorState, SessionIssueBanner, toastApiError } from "./ui/error-state";
import { OwnerPanelSkeleton } from "./ui/skeletons";

export interface ExtendedOwnerPayload extends OwnerTreePayload {
  ownerBank?: {
    display_name?: string | null;
  } | null;
  summary?: {
    totalRaisedKobo: number;
    totalFeesKobo: number;
    availableBalanceKobo: number;
    totalBoxes: number;
    giftCount: number;
    minPayoutKobo?: number;
  };
}

export interface OwnerBankSummary {
  verified: boolean;
  bankName: string;
  last4: string;
  accountName: string;
}

interface OwnerPanelProps {
  slug: string;
  treeContainerRef: React.RefObject<HTMLDivElement | null>;
  onVisibilityChanged: () => void;
  activeTab?: "all" | "tree" | "share" | "payouts" | "settings";
  hideTopStats?: boolean;
  hideShareActions?: boolean;
  onDataSync?: (
    payload: ExtendedOwnerPayload,
    bank: OwnerBankSummary,
    newGiftIds: string[]
  ) => void;
  onCopyLink?: () => void;
}

const PRIMARY_CARD =
  "rounded-[16px] border-[2px] border-[#111] bg-white shadow-[3px_3px_0_#111]";
const SECONDARY_CARD =
  "rounded-[16px] border-[1.5px] border-[#111] bg-white";
const SECONDARY_SURFACE =
  "rounded-[14px] border-[1.5px] border-[#111] bg-[#FFF6E5]/80";
const BTN_BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] font-body font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF6E5] disabled:pointer-events-none disabled:opacity-50 cursor-pointer";
const BTN_PRIMARY = `${BTN_BASE} border-[2px] border-[#111] bg-[#FF6B35] text-[#111] shadow-[3px_3px_0_#111] hover:bg-[#ff7b4d] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111]`;
const BTN_FOREST = `${BTN_BASE} border-[2px] border-[#111] bg-[#12372A] text-[#FFF6E5] shadow-[3px_3px_0_#111] hover:bg-[#174636] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111]`;
const BTN_SECONDARY = `${BTN_BASE} border-[2px] border-[#111] bg-white text-[#111] shadow-[2px_2px_0_#111] hover:bg-[#FAF6EE] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none`;

export function OwnerPanel({
  slug,
  treeContainerRef,
  onVisibilityChanged,
  activeTab = "all",
  hideTopStats = false,
  hideShareActions = false,
  onDataSync,
  onCopyLink,
}: OwnerPanelProps) {
  const router = useRouter();
  const channelSuffix = useId();
  const { showToast } = useToast();
  const reducedMotion = useReducedMotion();
  const [data, setData] = useState<ExtendedOwnerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [highlightedGiftIds, setHighlightedGiftIds] = useState<Set<string>>(new Set());

  // Extended tree settings state
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editKind, setEditKind] = useState<TreeKind>("gift");
  const [editDescription, setEditDescription] = useState("");
  const [editItemName, setEditItemName] = useState("Gift box");
  const [editItemIcon, setEditItemIcon] = useState<ItemIconId>("gift");
  const [editUnitPriceNaira, setEditUnitPriceNaira] = useState(1000);
  const [editQuickPicksText, setEditQuickPicksText] = useState("1, 3, 5, 10");
  const [editAllowCustomAmount, setEditAllowCustomAmount] = useState(false);
  const [editGoalNaira, setEditGoalNaira] = useState("");
  const [editDeadlineDate, setEditDeadlineDate] = useState("");
  const [editCtaLabel, setEditCtaLabel] = useState("");
  const [editThankYou, setEditThankYou] = useState("");
  const [editAskName, setEditAskName] = useState<ContributorNamePolicy>("optional");
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<"idle" | "dirty" | "saving" | "saved">("idle");
  const settingsInitializedRef = useRef(false);
  const dirtySettingsRef = useRef(false);

  // Bank settings state
  const [bankState, setBankState] = useState<BankVerificationState>({
    bankCode: "",
    accountNumber: "",
    verifiedName: null,
    confirmed: false,
  });
  const [savedBankName, setSavedBankName] = useState<string>("");
  const [savedBankVerified, setSavedBankVerified] = useState(false);
  const [editingBank, setEditingBank] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [resolvingBank, setResolvingBank] = useState(false);
  const [recheckingGiftId, setRecheckingGiftId] = useState<string | null>(null);

  const knownConfirmedGiftIdsRef = useRef<Set<string> | null>(null);
  const bankSummaryRef = useRef<OwnerBankSummary>({
    verified: false,
    bankName: "",
    last4: "",
    accountName: "",
  });
  const onDataSyncRef = useRef(onDataSync);
  const onVisibilityChangedRef = useRef(onVisibilityChanged);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    onDataSyncRef.current = onDataSync;
    onVisibilityChangedRef.current = onVisibilityChanged;
    showToastRef.current = showToast;
  }, [onDataSync, onVisibilityChanged, showToast]);

  const [authIssue, setAuthIssue] = useState<"transient" | "expired" | null>(null);
  const showSkeleton = useDelayedPending(loading, 150);
  const authIssueRef = useRef<"transient" | "expired" | null>(null);
  const consecutiveErrorsRef = useRef(0);

  const fetchOwnerData = useCallback(
    async (options?: {
      silent?: boolean;
      notifyNewGift?: boolean;
    }): Promise<boolean> => {
      if (authIssueRef.current && options?.silent) {
        return false;
      }

      const route =
        typeof window !== "undefined" ? window.location.pathname : "/dashboard";
      const supabase = createClient();

      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData?.session) {
          const outcome = await handleClientAuthFailure({
            supabase,
            route,
            reason: "owner_panel_no_session",
            delayMs: 0,
          });
          if (outcome !== "recovered") {
            authIssueRef.current = outcome;
            setAuthIssue(outcome);
            setLoading(false);
            return false;
          }
        }
      }

      if (!options?.silent) {
        setLoading(true);
      }
      setLoadError(null);

      try {
        type BankSettingsResp = {
          settings?: {
            bank_code?: string;
            bank_name?: string;
            account_number?: string;
            account_name?: string;
          } | null;
          bank?: {
            bank_code?: string;
            bank_name?: string;
            account_number?: string;
            account_name?: string;
          } | null;
          bankVerified?: boolean;
          minPayoutKobo?: number;
        };

        let [ownerRes, bankRes] = await Promise.all([
          apiFetch<ExtendedOwnerPayload>(`/api/trees/${slug}/owner`, {
            cache: "no-store",
          }),
          apiFetch<BankSettingsResp>("/api/payouts/settings", {
            cache: "no-store",
          }),
        ]);

        const got401 =
          (!ownerRes.ok && ownerRes.error.status === 401) ||
          (!bankRes.ok && bankRes.error.status === 401);

        if (got401) {
          const outcome = await handleClientAuthFailure({
            supabase,
            route,
            reason: "owner_panel_401",
          });
          if (outcome === "recovered") {
            [ownerRes, bankRes] = await Promise.all([
              apiFetch<ExtendedOwnerPayload>(`/api/trees/${slug}/owner`, {
                cache: "no-store",
              }),
              apiFetch<BankSettingsResp>("/api/payouts/settings", {
                cache: "no-store",
              }),
            ]);
          } else {
            authIssueRef.current = outcome;
            setAuthIssue(outcome);
            setLoading(false);
            return false;
          }
        }

        if (
          (!ownerRes.ok && ownerRes.error.status === 401) ||
          (!bankRes.ok && bankRes.error.status === 401)
        ) {
          logAuthRedirectDecision({
            reason: "owner_panel_401_after_retry",
            route,
            errorCode: "http_401",
          });
          authIssueRef.current = "expired";
          setAuthIssue("expired");
          setLoading(false);
          return false;
        }

        authIssueRef.current = null;
        setAuthIssue(null);

        if (!ownerRes.ok) {
          consecutiveErrorsRef.current += 1;
          if (!options?.silent) {
            setLoadError(ownerRes.error.message);
          } else {
            toastApiError(showToastRef.current, ownerRes.error);
          }
          return false;
        }

        consecutiveErrorsRef.current = 0;
        const json = ownerRes.data;

        // Detect newly confirmed gifts after initial load
        const currentConfirmedIds = new Set(
          json.gifts.filter((g) => g.status === "confirmed").map((g) => g.id)
        );
        const newlyAdded: string[] = [];
        if (knownConfirmedGiftIdsRef.current && options?.notifyNewGift) {
          for (const id of currentConfirmedIds) {
            if (!knownConfirmedGiftIdsRef.current.has(id)) {
              newlyAdded.push(id);
            }
          }
          if (newlyAdded.length > 0) {
            showToastRef.current("New gift received", "success");
            setHighlightedGiftIds((prev) => {
              const next = new Set(prev);
              for (const id of newlyAdded) next.add(id);
              return next;
            });
            setTimeout(() => {
              setHighlightedGiftIds((prev) => {
                const next = new Set(prev);
                for (const id of newlyAdded) next.delete(id);
                return next;
              });
            }, 4000);
          }
        }
        knownConfirmedGiftIdsRef.current = currentConfirmedIds;

        let nextBankSummary: OwnerBankSummary = bankSummaryRef.current;

        if (bankRes.ok) {
          const b = bankRes.data;
          const s = b.settings ?? b.bank ?? null;
          if (s) {
            const verified =
              typeof b.bankVerified === "boolean"
                ? b.bankVerified
                : isSavedAccountVerified(s);
            const resolvedBankName =
              s.bank_name ||
              findNigerianBank(s.bank_code || "")?.name ||
              s.bank_code ||
              "";
            const last4 = String(s.account_number || "").slice(-4);
            const acctName = String(s.account_name || "");

            setSavedBankVerified(verified);
            setSavedBankName(resolvedBankName);

            nextBankSummary = {
              verified,
              bankName: resolvedBankName,
              last4,
              accountName: acctName,
            };
            bankSummaryRef.current = nextBankSummary;

            setBankState((prev) =>
              prev.bankCode || prev.accountNumber
                ? prev
                : {
                    bankCode: s.bank_code || "",
                    accountNumber: s.account_number || "",
                    verifiedName: verified ? (s.account_name ?? null) : null,
                    confirmed: verified,
                  }
            );
          }
        }

        setData(json);
        if (!settingsInitializedRef.current) {
          settingsInitializedRef.current = true;
          setEditDisplayName(json.ownerBank?.display_name ?? "");
          setEditTitle(json.tree.title);
          setEditKind(json.tree.kind ?? "gift");
          setEditDescription(json.tree.description ?? "");
          setEditItemName(json.tree.item_name ?? "Gift box");
          setEditItemIcon(json.tree.item_icon ?? "gift");
          setEditUnitPriceNaira(Math.round(Number(json.tree.box_price_kobo || 100000) / 100));
          setEditQuickPicksText((json.tree.quick_picks ?? [1, 3, 5, 10]).join(", "));
          setEditAllowCustomAmount(Boolean(json.tree.allow_custom_amount));
          setEditGoalNaira(
            json.tree.goal_amount_kobo
              ? String(Math.round(json.tree.goal_amount_kobo / 100))
              : ""
          );
          setEditDeadlineDate(
            json.tree.deadline_at ? json.tree.deadline_at.slice(0, 10) : ""
          );
          setEditCtaLabel(json.tree.cta_label ?? "");
          setEditThankYou(json.tree.thank_you_message ?? "");
          setEditAskName(json.tree.ask_contributor_name ?? "optional");
        }
        onDataSyncRef.current?.(json, nextBankSummary, newlyAdded);
        return true;
      } catch {
        consecutiveErrorsRef.current += 1;
        if (!options?.silent) {
          setLoadError("Something went wrong on our side. Try again.");
        }
        return false;
      } finally {
        if (!options?.silent) setLoading(false);
      }
    },
    [slug]
  );

  async function handleRetrySession() {
    setRetryingSession(true);
    authIssueRef.current = null;
    try {
      await fetchOwnerData({ silent: Boolean(data) });
    } finally {
      setRetryingSession(false);
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      void fetchOwnerData();
    });
  }, [fetchOwnerData]);

  // Live updates via Supabase Realtime for the owner's tree + >=15s fallback poll with backoff
  const treeId = data?.tree.id;
  useEffect(() => {
    if (!treeId || authIssue !== null) return;
    const supabase = createClient();
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    function scheduleNextPoll() {
      if (cancelled || authIssueRef.current || fallbackTimer) return;
      const errors = consecutiveErrorsRef.current;
      const delayMs = Math.min(120_000, 20_000 * Math.pow(2, errors));
      fallbackTimer = setTimeout(async () => {
        fallbackTimer = null;
        if (cancelled || authIssueRef.current) return;
        await fetchOwnerData({ silent: true, notifyNewGift: true });
        scheduleNextPoll();
      }, delayMs);
    }

    function stopFallbackPolling() {
      if (!fallbackTimer) return;
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }

    if (!supabase) {
      scheduleNextPoll();
      return () => {
        cancelled = true;
        stopFallbackPolling();
      };
    }

    const { data: authSub } = supabase.auth.onAuthStateChange((ev, session) => {
      if (ev === "SIGNED_OUT") {
        logAuthRedirectDecision({
          reason: "auth_state_signed_out",
          route: typeof window !== "undefined" ? window.location.pathname : "/dashboard",
          errorCode: "SIGNED_OUT",
        });
        authIssueRef.current = "expired";
        setAuthIssue("expired");
        stopFallbackPolling();
      } else if (session) {
        authIssueRef.current = null;
        setAuthIssue(null);
      }
    });

    const channel = supabase
      .channel(`owner-tree-${treeId}-${channelSuffix}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "gifts",
          filter: `tree_id=eq.${treeId}`,
        },
        () => {
          void fetchOwnerData({ silent: true, notifyNewGift: true });
          onVisibilityChangedRef.current();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payouts",
          filter: `tree_id=eq.${treeId}`,
        },
        () => {
          void fetchOwnerData({ silent: true });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          stopFallbackPolling();
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          scheduleNextPoll();
        }
      });

    return () => {
      cancelled = true;
      stopFallbackPolling();
      authSub.subscription.unsubscribe();
      void supabase.removeChannel(channel);
    };
  }, [fetchOwnerData, authIssue, treeId, channelSuffix]);

  async function handleCopyLink() {
    if (onCopyLink) {
      onCopyLink();
      return;
    }
    const url = `${getPublicBaseUrl()}/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    showToast("Link copied!", "success");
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
    const nextHidden = !currentlyHidden;
    setData((prev) =>
      prev
        ? {
            ...prev,
            gifts: prev.gifts.map((g) =>
              g.id === giftId ? { ...g, is_hidden: nextHidden } : g
            ),
          }
        : prev
    );
    try {
      const res = await fetch(`/api/trees/${slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_gift_hidden",
          giftId,
          isHidden: nextHidden,
        }),
      });
      if (res.ok) {
        showToast(nextHidden ? "Ornament hidden." : "Ornament visible again.", "info");
        onVisibilityChanged();
        return;
      }
    } catch {
      // fall through to rollback
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            gifts: prev.gifts.map((g) =>
              g.id === giftId ? { ...g, is_hidden: currentlyHidden } : g
            ),
          }
        : prev
    );
    showToast("Could not update ornament visibility.", "error");
  }

  async function handleToggleWallApproved(giftId: string, currentlyApproved: boolean) {
    const nextApproved = !currentlyApproved;
    setData((prev) =>
      prev
        ? {
            ...prev,
            gifts: prev.gifts.map((g) =>
              g.id === giftId ? { ...g, wall_approved: nextApproved } : g
            ),
          }
        : prev
    );
    try {
      const res = await fetch(`/api/trees/${slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_wall_approved",
          giftId,
          wallApproved: nextApproved,
        }),
      });
      if (res.ok) {
        showToast(
          nextApproved
            ? "Approved for public supporters wall."
            : "Removed from public supporters wall.",
          "info"
        );
        onVisibilityChanged();
        return;
      }
    } catch {
      // fall through to rollback
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            gifts: prev.gifts.map((g) =>
              g.id === giftId ? { ...g, wall_approved: currentlyApproved } : g
            ),
          }
        : prev
    );
    showToast("Could not update supporters wall.", "error");
  }

  async function handleRecheckGift(giftId: string) {
    if (recheckingGiftId) return;
    setRecheckingGiftId(giftId);
    try {
      const res = await fetch(`/api/trees/${slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "recheck_gift", giftId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || "Could not re-check payment.", "error");
        return;
      }
      if (json.status === "confirmed") {
        showToast("Payment confirmed! Balance updated.", "success");
        await fetchOwnerData({ silent: true, notifyNewGift: false });
        onVisibilityChanged();
      } else if (json.status === "underpaid") {
        showToast("Underpayment detected — flagged for review.", "info");
      } else if (json.status === "failed" || json.status === "expired") {
        showToast("This transfer expired or failed.", "info");
        await fetchOwnerData({ silent: true, notifyNewGift: false });
      } else {
        showToast("Still awaiting bank confirmation.", "info");
      }
    } catch {
      showToast("Could not re-check payment.", "error");
    } finally {
      setRecheckingGiftId(null);
    }
  }

  function handleExportGiftsCsv() {
    if (!data || data.gifts.length === 0) return;
    const headers = [
      "Date",
      "Contributor",
      "Anonymous",
      "Units",
      "You Receive (NGN)",
      "Giver Paid (NGN)",
      "Message",
    ];
    const rows = data.gifts.map((g) => [
      new Date(g.created_at).toISOString(),
      g.is_anonymous ? "Anonymous" : g.giver_name,
      g.is_anonymous ? "yes" : "no",
      g.quantity || 1,
      Math.round(getGiftOwnerReceivesKobo(g) / 100),
      Math.round(getGiftPaidKobo(g) / 100),
      g.message ?? "",
    ]);
    const csv = buildCsv(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-contributions.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV exported!", "success");
  }

  async function handleUploadMediaFile(
    kind: "cover" | "avatar",
    file: File
  ): Promise<string | null> {
    const form = new FormData();
    form.append("kind", kind);
    form.append("file", file);
    const res = await fetch(`/api/trees/${slug}/media`, {
      method: "POST",
      body: form,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.url) {
      const msg = json.error || "Could not upload image.";
      showToast(msg, "error");
      throw new Error(msg);
    }
    const uploadedUrl = String(json.url);
    setData((prev) => {
      if (!prev) return prev;
      const nextPayload: ExtendedOwnerPayload = {
        ...prev,
        tree: {
          ...prev.tree,
          ...(kind === "cover"
            ? { cover_image_url: uploadedUrl }
            : { avatar_url: uploadedUrl }),
        },
      };
      onDataSyncRef.current?.(nextPayload, bankSummaryRef.current, []);
      return nextPayload;
    });
    showToast(
      kind === "cover" ? "Cover image updated." : "Avatar updated.",
      "success"
    );
    onVisibilityChanged();
    return uploadedUrl;
  }

  async function handleRemoveMedia(kind: "cover" | "avatar"): Promise<boolean> {
    const previousUrl =
      kind === "cover"
        ? data?.tree.cover_image_url ?? null
        : data?.tree.avatar_url ?? null;
    setData((prev) =>
      prev
        ? {
            ...prev,
            tree: {
              ...prev.tree,
              ...(kind === "cover"
                ? { cover_image_url: null }
                : { avatar_url: null }),
            },
          }
        : prev
    );
    try {
      const res = await fetch(`/api/trees/${slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "cover" ? { cover_image_url: null } : { avatar_url: null }
        ),
      });
      if (res.ok) {
        setData((prev) => {
          if (!prev) return prev;
          onDataSyncRef.current?.(prev, bankSummaryRef.current, []);
          return prev;
        });
        showToast(
          kind === "cover" ? "Cover image removed." : "Avatar removed.",
          "info"
        );
        onVisibilityChanged();
        return true;
      }
    } catch {
      // fall through to rollback
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            tree: {
              ...prev.tree,
              ...(kind === "cover"
                ? { cover_image_url: previousUrl }
                : { avatar_url: previousUrl }),
            },
          }
        : prev
    );
    showToast("Could not remove image.", "error");
    return false;
  }

  async function toggleTreeBooleanField(
    field:
      | "is_amounts_public"
      | "show_on_leaderboard"
      | "show_public_wall"
      | "show_goal_progress",
    next: boolean,
    onMsg: string,
    offMsg: string
  ) {
    if (!data) return;
    const prevValue = data.tree[field];
    setSettingsError(null);
    setData((prev) =>
      prev ? { ...prev, tree: { ...prev.tree, [field]: next } } : prev
    );
    let errMsg = "Could not update setting. Please try again.";
    try {
      const res = await fetch(`/api/trees/${slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        if (json.tree) {
          setData((prev) => {
            if (!prev) return prev;
            const nextPayload: ExtendedOwnerPayload = {
              ...prev,
              tree: { ...prev.tree, ...json.tree },
            };
            onDataSyncRef.current?.(nextPayload, bankSummaryRef.current, []);
            return nextPayload;
          });
        }
        showToast(next ? onMsg : offMsg, "info");
        onVisibilityChanged();
        return;
      }
      if (typeof json.error === "string" && json.error.trim()) {
        errMsg = json.error;
      }
    } catch {
      // fall through to rollback
    }
    setData((prev) =>
      prev ? { ...prev, tree: { ...prev.tree, [field]: prevValue } } : prev
    );
    setSettingsError(errMsg);
    showToast(errMsg, "error");
  }

  function handleToggleAmountsPublic() {
    if (!data) return;
    void toggleTreeBooleanField(
      "is_amounts_public",
      !data.tree.is_amounts_public,
      "Amounts are now public.",
      "Amounts are now private."
    );
  }

  function handleToggleShowOnLeaderboard() {
    if (!data) return;
    void toggleTreeBooleanField(
      "show_on_leaderboard",
      !(data.tree.show_on_leaderboard ?? true),
      "Your tree is visible on the Top Trees board.",
      "Your tree is hidden from the Top Trees board."
    );
  }

  function handleTogglePublicWall() {
    if (!data) return;
    void toggleTreeBooleanField(
      "show_public_wall",
      !Boolean(data.tree.show_public_wall),
      "Public wall of supporters is enabled.",
      "Public wall of supporters is hidden."
    );
  }

  function handleToggleGoalProgress() {
    if (!data) return;
    void toggleTreeBooleanField(
      "show_goal_progress",
      !Boolean(data.tree.show_goal_progress),
      "Goal progress bar is now public.",
      "Goal progress bar hidden."
    );
  }

  const markSettingsDirty = useCallback(() => {
    dirtySettingsRef.current = true;
    setAutosaveStatus("dirty");
  }, []);

  const persistTreeDetails = useCallback(
    async (options?: { autosave?: boolean }) => {
      setSettingsError(null);
      if (
        (editKind === "support" || editKind === "fundraiser") &&
        editDescription.trim().length < 40
      ) {
        const msg = "Support and fundraiser pages require a description of at least 40 characters.";
        setSettingsError(msg);
        if (!options?.autosave) {
          showToastRef.current(msg, "error");
        }
        return;
      }

      const parsedQuickPicks = editQuickPicksText
        .split(",")
        .map((s) => Math.floor(Number(s.trim())))
        .filter((n) => Number.isFinite(n) && n >= 1);

      const parsedGoalKobo = editGoalNaira.trim()
        ? Math.round(Number(editGoalNaira) * 100)
        : null;

      const boxPriceKobo = Math.round(Number(editUnitPriceNaira) * 100);
      const quickPicks = parsedQuickPicks.length > 0 ? parsedQuickPicks : [1, 3, 5, 10];
      const deadlineIso = editDeadlineDate
        ? new Date(`${editDeadlineDate}T23:59:59.000Z`).toISOString()
        : null;

      if (options?.autosave) {
        setAutosaveStatus("saving");
      } else {
        setSavingSettings(true);
      }

      try {
        const tRes = await fetch(`/api/trees/${slug}/owner`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            display_name: editDisplayName.trim() || null,
            title: editTitle,
            kind: editKind,
            description: editDescription.trim() || null,
            item_name: editItemName.trim() || "Gift box",
            item_icon: editItemIcon,
            box_price_kobo: boxPriceKobo,
            quick_picks: quickPicks,
            allow_custom_amount: editAllowCustomAmount,
            goal_amount_kobo: parsedGoalKobo,
            deadline_at: deadlineIso,
            cta_label: editCtaLabel.trim() || null,
            thank_you_message: editThankYou.trim() || null,
            ask_contributor_name: editAskName,
          }),
        });
        const json = await tRes.json().catch(() => ({}));
        if (tRes.ok) {
          dirtySettingsRef.current = false;
          if (typeof json.display_name === "string") {
            setEditDisplayName(json.display_name);
          }
          const serverTree = json.tree;
          if (serverTree) {
            setData((prev) => {
              if (!prev) return prev;
              const nextPayload: ExtendedOwnerPayload = {
                ...prev,
                tree: { ...prev.tree, ...serverTree },
              };
              onDataSyncRef.current?.(nextPayload, bankSummaryRef.current, []);
              return nextPayload;
            });
            setEditTitle(serverTree.title ?? editTitle);
            setEditKind((serverTree.kind ?? editKind) as TreeKind);
            setEditDescription(serverTree.description ?? "");
            setEditItemName(serverTree.item_name ?? "Gift box");
            setEditItemIcon((serverTree.item_icon ?? "gift") as ItemIconId);
            setEditUnitPriceNaira(
              Math.round(Number(serverTree.box_price_kobo || boxPriceKobo) / 100)
            );
            setEditQuickPicksText((serverTree.quick_picks ?? quickPicks).join(", "));
            setEditAllowCustomAmount(Boolean(serverTree.allow_custom_amount));
            setEditGoalNaira(
              serverTree.goal_amount_kobo
                ? String(Math.round(serverTree.goal_amount_kobo / 100))
                : ""
            );
            setEditDeadlineDate(
              serverTree.deadline_at ? String(serverTree.deadline_at).slice(0, 10) : ""
            );
            setEditCtaLabel(serverTree.cta_label ?? "");
            setEditThankYou(serverTree.thank_you_message ?? "");
            setEditAskName((serverTree.ask_contributor_name ?? "optional") as ContributorNamePolicy);
          }
          setAutosaveStatus("saved");
          if (!options?.autosave) {
            showToastRef.current("Page settings updated.", "success");
          }
          onVisibilityChangedRef.current();
        } else {
          const errMsg = json.error || "Could not save settings.";
          setSettingsError(errMsg);
          setAutosaveStatus("idle");
          showToastRef.current(errMsg, "error");
        }
      } catch {
        const errMsg = "Could not save settings.";
        setSettingsError(errMsg);
        setAutosaveStatus("idle");
        showToastRef.current(errMsg, "error");
      } finally {
        if (!options?.autosave) {
          setSavingSettings(false);
        }
      }
    },
    [
      slug,
      editDisplayName,
      editTitle,
      editKind,
      editDescription,
      editItemName,
      editItemIcon,
      editUnitPriceNaira,
      editQuickPicksText,
      editAllowCustomAmount,
      editGoalNaira,
      editDeadlineDate,
      editCtaLabel,
      editThankYou,
      editAskName,
    ]
  );

  useEffect(() => {
    if (!settingsInitializedRef.current || !dirtySettingsRef.current) return;
    const timer = setTimeout(() => {
      void persistTreeDetails({ autosave: true });
    }, 600);
    return () => clearTimeout(timer);
  }, [persistTreeDetails]);

  async function handleSaveTreeDetails(e: React.FormEvent) {
    e.preventDefault();
    await persistTreeDetails({ autosave: false });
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
        setSavedBankName(bank?.name ?? bankState.bankCode);
        setEditingBank(false);
        if (json.accountName) {
          setBankState((prev) => ({
            ...prev,
            verifiedName: String(json.accountName),
            confirmed: true,
          }));
        }
        showToast("Verified payout bank details saved.", "success");
        await fetchOwnerData({ silent: true });
        onVisibilityChangedRef.current();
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
        await fetchOwnerData({ silent: true });
        onVisibilityChangedRef.current();
      }
    } finally {
      setPayoutLoading(false);
    }
  }

  async function handleEndTree() {
    if (authIssue) return;
    try {
      const res = await apiFetch(`/api/trees/${slug}/owner`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Tree ended. Your history and payouts are kept.", "info");
        router.push("/dashboard");
        router.refresh();
      } else {
        if (res.error.status === 401) {
          authIssueRef.current = "expired";
          setAuthIssue("expired");
        }
        toastApiError(showToast, res.error, "Could not end tree.");
      }
    } catch {
      showToast("Something went wrong on our side. Try again.", "error");
    }
  }

  const signInRedirectHref =
    typeof window !== "undefined"
      ? `/login?redirectTo=${encodeURIComponent(window.location.pathname + window.location.search)}`
      : "/login?redirectTo=/dashboard";

  if (loading && !data) {
    return showSkeleton ? (
      <OwnerPanelSkeleton onRetry={() => void fetchOwnerData()} />
    ) : (
      <div className="min-h-[320px]" />
    );
  }

  if (!data && authIssue) {
    return (
      <SessionIssueBanner
        mode={authIssue}
        onRetry={() => void handleRetrySession()}
        retrying={retryingSession}
        signInHref={signInRedirectHref}
      />
    );
  }

  if (!data && loadError) {
    return (
      <ErrorState
        title="Could not load owner controls"
        message={loadError}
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

  const confirmedGifts = gifts.filter((g) => g.status === "confirmed");
  const totalOwnerReceivesKobo = confirmedGifts.reduce(
    (sum, g) => sum + getGiftOwnerReceivesKobo(g),
    0
  );
  const totalGiverPaidKobo = confirmedGifts.reduce(
    (sum, g) => sum + getGiftPaidKobo(g),
    0
  );

  const showTreeSection = activeTab === "all" || activeTab === "tree";
  const showPayoutsSection = activeTab === "all" || activeTab === "payouts";
  const showSettingsSection = activeTab === "all" || activeTab === "settings";

  if (activeTab === "share") {
    return null;
  }

  return (
    <section aria-label="Tree owner controls" className="space-y-6 text-[#111]">
      {authIssue && (
        <SessionIssueBanner
          mode={authIssue}
          onRetry={() => void handleRetrySession()}
          retrying={retryingSession}
          signInHref={signInRedirectHref}
        />
      )}
      {!hideShareActions && (
        <div className={`${PRIMARY_CARD} flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between`}>
          <div>
            <span className="inline-block rounded-full border border-[#111]/25 bg-[#FFF6E5] px-3 py-0.5 text-xs font-bold uppercase text-[#12372A]">
              Owner Mode
            </span>
            <h2 className="mt-1 font-display text-2xl text-[#12372A]">
              Tree Ledger &amp; Controls
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`${BTN_SECONDARY} px-4 text-xs`}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copied ? "Copied!" : "Copy link"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSnapshot}
              disabled={downloading}
              className={`${BTN_PRIMARY} px-4 text-xs`}
            >
              {downloading ? (
                <ButtonSpinner className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{downloading ? "Exporting..." : "Download snapshot"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Stats Grid (only shown on PublicTreeView when not already rendered above) */}
      {!hideTopStats && showTreeSection && (
        <div className="grid grid-cols-2 gap-4">
          <div className={`${PRIMARY_CARD} p-4`}>
            <p className="text-xs font-bold uppercase text-[#111]/60">Boxes received</p>
            <p className="mt-1 font-display text-2xl text-[#12372A] tabular-nums">
              {stats.total_boxes.toLocaleString()}
            </p>
          </div>
          <div className="rounded-[14px] border-[1.5px] border-[#111] bg-[#7BD389] p-4 shadow-[3px_3px_0_#111]">
            <p className="text-xs font-bold uppercase text-[#111]/75">Balance</p>
            <p className="mt-1 font-display text-2xl text-[#111] tabular-nums">
              {formatNaira(stats.available_balance_kobo)}
            </p>
          </div>
        </div>
      )}

      {/* Recent Activity (My tree tab) */}
      {showTreeSection && (
        <div className={`${SECONDARY_CARD} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#111]/10">
            <div>
              <h2 className="font-display text-2xl text-[#12372A]">Recent activity</h2>
              <p className="text-xs text-[#111]/60">
                {tree.kind === "support"
                  ? "Updates live as supporters contribute"
                  : tree.kind === "fundraiser"
                    ? "Updates live as contributions arrive"
                    : "Updates live as gifts arrive"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border-[1.5px] border-[#111] bg-[#FFF6E5] px-3 py-1 text-xs font-bold tabular-nums text-[#12372A]">
                {formatTreeCountLabel({
                  count: gifts.length,
                  kind: tree.kind ?? "gift",
                  itemName: tree.item_name,
                })}
              </span>
              {gifts.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportGiftsCsv}
                  className={`${BTN_SECONDARY} min-h-[36px] px-3 text-xs`}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
          </div>

          {gifts.length === 0 ? (
            <div className="py-6 text-center">
              <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-[12px] border-[1.5px] border-[#111] bg-[#FFF6E5] text-[#12372A]">
                <ItemIcon icon={tree.item_icon ?? "gift"} className="h-5 w-5" />
              </div>
              <p className="font-display text-lg text-[#12372A]">No activity yet</p>
              <p className="mt-1 text-xs font-medium text-[#111]/65">
                {tree.kind === "support"
                  ? "Share your link to get your first supporter"
                  : tree.kind === "fundraiser"
                    ? "Share your link to get your first contribution"
                    : "Share your link to get your first gift"}
              </p>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className={`${BTN_PRIMARY} mt-3.5 px-5 text-xs`}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copied ? "Copied!" : "Copy link"}</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#111]/10">
              {gifts.map((g) => {
                const paid = getGiftPaidKobo(g);
                const youReceive = getGiftOwnerReceivesKobo(g);
                const isNew = highlightedGiftIds.has(g.id);
                const Wrapper = reducedMotion ? "li" : motion.li;
                const motionProps = reducedMotion
                  ? {}
                  : {
                      initial: isNew ? { opacity: 0, x: -12 } : false,
                      animate: { opacity: 1, x: 0 },
                      transition: { duration: 0.22 },
                    };

                return (
                  <Wrapper
                    key={g.id}
                    {...motionProps}
                    className={`flex flex-col gap-3 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isNew ? "bg-[#ECF8EF]/70 -mx-2 px-2 rounded-[10px]" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-[#111] bg-[#FFF6E5] text-[#12372A]">
                        <ItemIcon icon={tree.item_icon ?? "gift"} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-[#111]">
                            {g.is_anonymous ? "Anonymous" : g.giver_name}
                          </span>
                          {g.status === "pending" ? (
                            <span className="rounded-full border border-[#111] bg-[#FFE27A] px-2 py-0.5 text-[11px] font-bold text-[#111]">
                              Awaiting confirmation
                            </span>
                          ) : (
                            <span className="text-xs font-bold tabular-nums text-[#12372A]">
                              You receive {formatNaira(youReceive)}
                            </span>
                          )}
                          <span className="font-body tabular-nums text-[11px] text-[#111]/55">
                            · Giver paid {formatNaira(paid)} ·{" "}
                            {new Date(g.created_at).toLocaleDateString()}
                          </span>
                        </div>

                        {g.message && (
                          <p className="break-words text-sm text-[#111]/85">
                            &ldquo;{g.message}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {g.status === "pending" && (
                        <button
                          type="button"
                          disabled={recheckingGiftId === g.id}
                          onClick={() => void handleRecheckGift(g.id)}
                          className={`${BTN_SECONDARY} min-h-[36px] px-3 text-xs`}
                        >
                          {recheckingGiftId === g.id ? "Checking..." : "Re-check now"}
                        </button>
                      )}
                      {g.is_public_supporter && g.message && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleWallApproved(g.id, Boolean(g.wall_approved))
                          }
                          className={`min-h-[38px] rounded-[10px] border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            g.wall_approved
                              ? "border-[#12372A]/30 bg-[#ECF8EF] text-[#125B33]"
                              : "border-[#111]/25 bg-white text-[#111] hover:bg-[#FAF6EE]"
                          }`}
                        >
                          {g.wall_approved ? "On public wall" : "Approve for wall"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleHide(g.id, g.is_hidden)}
                        aria-label={g.is_hidden ? "Unhide gift" : "Hide gift"}
                        className={`${BTN_SECONDARY} shrink-0 px-3.5 text-xs`}
                      >
                        {g.is_hidden ? (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Unhide</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hide</span>
                          </>
                        )}
                      </button>
                    </div>
                  </Wrapper>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Payouts Tab */}
      {showPayoutsSection && (
        <div className="space-y-6">
          {/* Payout Bank Card */}
          <div className={`${PRIMARY_CARD} space-y-5 p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl text-[#12372A]">
                  Payout Bank Account
                </h2>
                <p className="text-xs text-[#111]/60">
                  Your verified Nigerian bank account for receiving payouts
                </p>
              </div>
              {savedBankVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#12372A]/25 bg-[#ECF8EF] px-3 py-1 text-xs font-bold uppercase text-[#125B33]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified
                </span>
              ) : (
                <span className="rounded-full border border-[#111]/20 bg-[#FFF6E5] px-3 py-1 text-xs font-bold uppercase text-[#111]/75">
                  Unverified
                </span>
              )}
            </div>

            {savedBankVerified && !editingBank && bankState.accountNumber ? (
              <div className={`${SECONDARY_SURFACE} flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm`}>
                <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-bold text-[#111]">
                    {savedBankName ||
                      findNigerianBank(bankState.bankCode)?.name ||
                      bankState.bankCode}
                  </span>
                  <span className="text-[#111]/35" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-xs font-bold text-[#111]/80 tabular-nums">
                    ****{bankState.accountNumber.slice(-4)}
                  </span>
                  {bankState.verifiedName && (
                    <>
                      <span className="text-[#111]/35" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-[#12372A]">
                        {bankState.verifiedName}
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingBank(true)}
                  className={`${BTN_SECONDARY} px-4 text-xs`}
                >
                  Change
                </button>
              </div>
            ) : (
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
                    className="min-h-[44px] min-w-0 flex-1 rounded-[14px] border border-[#111]/25 bg-white px-3.5 py-2.5 font-body tabular-nums text-sm font-bold text-[#111] focus:border-[#12372A] focus:outline-none focus:ring-2 focus:ring-[#12372A]/20"
                  />
                  <button
                    type="button"
                    onClick={handleResolveAccount}
                    disabled={resolvingBank || !/^\d{10}$/.test(bankState.accountNumber)}
                    className={`${BTN_SECONDARY} shrink-0 px-4 text-xs`}
                  >
                    {resolvingBank ? "Checking..." : "Verify"}
                  </button>
                </div>

                {bankError && (
                  <div
                    role="alert"
                    className="rounded-[12px] border border-[#DC2626]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#B91C1C] sm:col-span-2"
                  >
                    {bankError}
                  </div>
                )}

                {bankState.verifiedName && (
                  <div className={`${SECONDARY_SURFACE} space-y-2 p-3.5 sm:col-span-2`}>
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
                          setBankState((prev) => ({
                            ...prev,
                            confirmed: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-[#12372A]"
                      />
                      <span>This is my account</span>
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button
                    type="submit"
                    disabled={savingBank || !canSaveVerifiedBank(bankState)}
                    className={`${BTN_FOREST} px-5 text-xs`}
                  >
                    {savingBank && <ButtonSpinner className="h-3.5 w-3.5" />}
                    <span>{savingBank ? "Saving..." : "Save Bank Details"}</span>
                  </button>
                  {savedBankVerified && (
                    <button
                      type="button"
                      onClick={() => setEditingBank(false)}
                      className={`${BTN_SECONDARY} px-4 text-xs`}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="flex flex-col gap-3 border-t border-[#111]/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-[#111]/75">
                  Available to withdraw:{" "}
                  <strong className="font-bold text-[#12372A] tabular-nums">
                    {formatNaira(stats.available_balance_kobo)}
                  </strong>
                </p>
                {stats.available_balance_kobo < minPayoutKobo && (
                  <p className="text-xs text-[#111]/60">
                    Minimum payout is {formatNaira(minPayoutKobo)}.
                  </p>
                )}
                {!savedBankVerified && (
                  <p className="text-xs text-[#111]/60">
                    Verify and save your bank account before requesting a payout.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleRequestPayout}
                disabled={
                  payoutLoading ||
                  !savedBankVerified ||
                  stats.available_balance_kobo < minPayoutKobo
                }
                className={`${BTN_PRIMARY} px-5 text-xs`}
              >
                {payoutLoading && <ButtonSpinner className="h-3.5 w-3.5" />}
                <span>
                  {payoutLoading
                    ? "Requesting..."
                    : `Request Payout (${formatNaira(stats.available_balance_kobo)})`}
                </span>
              </button>
            </div>
          </div>

          {/* Payout Requests History */}
          <div className={`${SECONDARY_CARD} space-y-4 p-5 sm:p-6`}>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <div>
                <h3 className="font-display text-xl text-[#12372A]">Payout Requests</h3>
                <p className="text-xs text-[#111]/65">
                  Payouts are sent manually, usually within 24 hours.
                </p>
              </div>
              <p className="font-body tabular-nums text-xs">
                <span className="font-bold text-[#12372A]">
                  You receive {formatNaira(totalOwnerReceivesKobo)}
                </span>{" "}
                <span className="text-[#111]/55">
                  · Giver paid {formatNaira(totalGiverPaidKobo)}
                </span>
              </p>
            </div>

            {payouts.length === 0 ? (
              <div className={`${SECONDARY_SURFACE} p-4 text-xs font-medium text-[#111]/70`}>
                No payout requests yet. Once your balance reaches{" "}
                {formatNaira(minPayoutKobo)}, you can request a payout above.
              </div>
            ) : (
              <ul className="divide-y divide-[#111]/10">
                {payouts.map((p) => {
                  const requestedDate = new Date(p.created_at).toLocaleDateString();
                  const paidDate = p.paid_at
                    ? new Date(p.paid_at).toLocaleDateString()
                    : null;
                  return (
                    <li
                      key={p.id}
                      className="flex flex-col gap-2 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="font-display text-lg text-[#12372A] tabular-nums">
                          {formatNaira(p.amount_kobo)}
                        </div>
                        <div className="mt-0.5 text-[#111]/60">
                          {p.bank_name} · ****{String(p.account_number || "").slice(-4)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="rounded-full border border-[#12372A]/20 bg-[#ECF8EF] px-2.5 py-0.5 text-[#125B33]">
                          Requested · {requestedDate}
                        </span>
                        <span className="text-[#111]/40" aria-hidden="true">
                          →
                        </span>
                        {p.status === "paid" ? (
                          <span className="rounded-full border border-[#12372A]/20 bg-[#ECF8EF] px-2.5 py-0.5 text-[#125B33]">
                            Paid{paidDate ? ` · ${paidDate}` : ""}
                          </span>
                        ) : p.status === "rejected" ? (
                          <span className="rounded-full border border-[#DC2626]/30 bg-[#FEF2F2] px-2.5 py-0.5 text-[#B91C1C]">
                            Rejected{p.rejection_reason ? ` · ${p.rejection_reason}` : ""}
                          </span>
                        ) : (
                          <span className="rounded-full border border-[#111]/20 bg-[#FFF6E5] px-2.5 py-0.5 text-[#111]/75">
                            Paid (pending)
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Settings Tab */}
      {showSettingsSection && (
        <div className="space-y-6">
          <div className={`${PRIMARY_CARD} space-y-4 p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl text-[#12372A]">Tree Settings</h2>
              {autosaveStatus !== "idle" && (
                <span
                  aria-live="polite"
                  className={`inline-flex items-center rounded-full border-[1.5px] border-[#111] px-3 py-0.5 text-xs font-bold ${
                    autosaveStatus === "saving"
                      ? "bg-[#FFF6E5] text-[#111]"
                      : autosaveStatus === "dirty"
                        ? "bg-[#FFE27A] text-[#111]"
                        : "bg-[#ECF8EF] text-[#125B33]"
                  }`}
                >
                  {autosaveStatus === "saving"
                    ? "Saving..."
                    : autosaveStatus === "dirty"
                      ? "Unsaved changes"
                      : "Saved"}
                </span>
              )}
            </div>

            {settingsError && (
              <div
                role="alert"
                className="rounded-[12px] border-[1.5px] border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-xs font-bold text-[#991B1B]"
              >
                {settingsError}
              </div>
            )}

            <div className="divide-y divide-[#111]/10">
              <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                <span className="text-sm font-bold text-[#111]">
                  {editKind === "gift"
                    ? "Show gift amounts publicly on ornaments"
                    : "Show amounts publicly"}
                </span>
                <input
                  type="checkbox"
                  checked={tree.is_amounts_public}
                  onChange={handleToggleAmountsPublic}
                  className="h-5 w-5 shrink-0 accent-[#12372A]"
                />
              </label>

              <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                <span>
                  <span className="block text-sm font-bold text-[#111]">
                    Show my tree on the public Top Trees board
                  </span>
                  <span className="block text-xs text-[#111]/65">
                    Displays your tree title and{" "}
                    {(editItemName.trim() || "Gift box").toLowerCase()} count on the Top
                    Trees board (never amounts).
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={tree.show_on_leaderboard ?? true}
                  onChange={handleToggleShowOnLeaderboard}
                  className="h-5 w-5 shrink-0 accent-[#12372A]"
                />
              </label>
              <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                <span>
                  <span className="block text-sm font-bold text-[#111]">
                    Show public wall of supporters
                  </span>
                  <span className="block text-xs text-[#111]/65">
                    Shows only messages you approve where the contributor opted in (never amounts).
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(tree.show_public_wall)}
                  onChange={handleTogglePublicWall}
                  className="h-5 w-5 shrink-0 accent-[#12372A]"
                />
              </label>

              {editKind === "fundraiser" && (
                <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                  <span>
                    <span className="block text-sm font-bold text-[#111]">
                      Show fundraiser progress bar publicly
                    </span>
                    <span className="block text-xs text-[#111]/65">
                      Displays total raised toward your goal on your public page.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(tree.show_goal_progress)}
                    onChange={handleToggleGoalProgress}
                    className="h-5 w-5 shrink-0 accent-[#12372A]"
                  />
                </label>
              )}
            </div>

            {/* Cover & Avatar Uploads */}
            <div className="grid gap-4 border-t border-[#111]/10 pt-4 sm:grid-cols-2">
              <MediaUploadField
                id="upload-cover"
                label="Cover image (PNG/JPG/WebP, max 2MB)"
                variant="cover"
                currentUrl={tree.cover_image_url ?? null}
                onUpload={(file) => handleUploadMediaFile("cover", file)}
                onRemove={() => handleRemoveMedia("cover")}
              />
              <MediaUploadField
                id="upload-avatar"
                label="Avatar image (PNG/JPG/WebP, max 2MB)"
                variant="avatar"
                currentUrl={tree.avatar_url ?? null}
                onUpload={(file) => handleUploadMediaFile("avatar", file)}
                onRemove={() => handleRemoveMedia("avatar")}
              />
            </div>

            <form
              onSubmit={handleSaveTreeDetails}
              className="space-y-4 border-t border-[#111]/10 pt-4"
            >
              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase text-[#111]/70">
                  Page purpose
                </span>
                <div className="grid gap-2 sm:grid-cols-3">
                  {TREE_KINDS.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        markSettingsDirty();
                        setEditKind(k.id);
                      }}
                      className={`min-h-[44px] rounded-[12px] border-[2px] px-3 py-2 text-left text-xs font-bold transition-all active:translate-y-[1px] cursor-pointer ${
                        editKind === k.id
                          ? "border-[#111] bg-[#ECF8EF] text-[#125B33] shadow-[2px_2px_0_#111]"
                          : "border-[#111]/30 bg-white text-[#111]/75 hover:border-[#111] hover:bg-[#FAF6EE]"
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-tree-title" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Page title
                  </label>
                  <input
                    id="edit-tree-title"
                    type="text"
                    required
                    maxLength={60}
                    value={editTitle}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditTitle(e.target.value);
                    }}
                    className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold text-[#111]"
                  />
                </div>
                <div>
                  <label htmlFor="edit-cta" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Button text (CTA)
                  </label>
                  <input
                    id="edit-cta"
                    type="text"
                    maxLength={40}
                    value={editCtaLabel}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditCtaLabel(e.target.value);
                    }}
                    placeholder="Default for purpose"
                    className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold text-[#111]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-display-name" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                  Name shown on your cards
                </label>
                <input
                  id="edit-display-name"
                  type="text"
                  maxLength={40}
                  value={editDisplayName}
                  onChange={(e) => {
                    markSettingsDirty();
                    setEditDisplayName(e.target.value);
                  }}
                  placeholder="e.g. Zayd"
                  className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold text-[#111]"
                />
              </div>

              <div>
                <label htmlFor="edit-description" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                  Story / description {editKind !== "gift" ? "(min 40 chars)" : "(optional)"}
                </label>
                <textarea
                  id="edit-description"
                  rows={3}
                  maxLength={500}
                  value={editDescription}
                  onChange={(e) => {
                    markSettingsDirty();
                    setEditDescription(e.target.value);
                  }}
                  className="w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2.5 text-sm text-[#111]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-item-name" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Item name
                  </label>
                  <input
                    id="edit-item-name"
                    type="text"
                    required
                    maxLength={30}
                    value={editItemName}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditItemName(e.target.value);
                    }}
                    className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold text-[#111]"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Item icon
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SAFE_ITEM_ICONS.map((ic) => (
                      <button
                        key={ic.id}
                        type="button"
                        title={ic.label}
                        aria-label={ic.label}
                        onClick={() => {
                          markSettingsDirty();
                          setEditItemIcon(ic.id);
                        }}
                        className={`flex h-11 w-11 items-center justify-center rounded-[10px] border-[2px] transition-all active:translate-y-[1px] cursor-pointer ${
                          editItemIcon === ic.id
                            ? "border-[#111] bg-[#FF6B35] text-[#111] shadow-[2px_2px_0_#111]"
                            : "border-[#111]/30 bg-white text-[#111]/75 hover:border-[#111]"
                        }`}
                      >
                        <ItemIcon icon={ic.id} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-unit-price" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Price per unit (₦)
                  </label>
                  <input
                    id="edit-unit-price"
                    type="number"
                    min={500}
                    max={100000}
                    step={100}
                    value={editUnitPriceNaira}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditUnitPriceNaira(Number(e.target.value));
                    }}
                    className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold tabular-nums text-[#111]"
                  />
                </div>
                <div>
                  <label htmlFor="edit-quick-picks" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Quick picks (comma-separated)
                  </label>
                  <input
                    id="edit-quick-picks"
                    type="text"
                    value={editQuickPicksText}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditQuickPicksText(e.target.value);
                    }}
                    placeholder="1, 3, 5, 10"
                    className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold tabular-nums text-[#111]"
                  />
                </div>
              </div>

              {editKind === "fundraiser" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-goal-naira" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                      Goal amount (₦, optional)
                    </label>
                    <input
                      id="edit-goal-naira"
                      type="number"
                      min={1000}
                      max={50000000}
                      value={editGoalNaira}
                      onChange={(e) => {
                        markSettingsDirty();
                        setEditGoalNaira(e.target.value);
                      }}
                      className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold tabular-nums text-[#111]"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-deadline" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                      Deadline (optional)
                    </label>
                    <input
                      id="edit-deadline"
                      type="date"
                      value={editDeadlineDate}
                      onChange={(e) => {
                        markSettingsDirty();
                        setEditDeadlineDate(e.target.value);
                      }}
                      className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold text-[#111]"
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-ask-name" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                    Contributor name field
                  </label>
                  <select
                    id="edit-ask-name"
                    value={editAskName}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditAskName(e.target.value as ContributorNamePolicy);
                    }}
                    className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm font-bold text-[#111]"
                  >
                    <option value="optional">Optional</option>
                    <option value="required">Required (unless anonymous)</option>
                  </select>
                </div>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 self-end rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5]/80 px-3.5 py-2">
                  <input
                    type="checkbox"
                    checked={editAllowCustomAmount}
                    onChange={(e) => {
                      markSettingsDirty();
                      setEditAllowCustomAmount(e.target.checked);
                    }}
                    className="h-4 w-4 accent-[#12372A]"
                  />
                  <span className="text-xs font-bold text-[#111]">Allow custom amount</span>
                </label>
              </div>

              <div>
                <label htmlFor="edit-thank-you" className="mb-1 block text-xs font-bold uppercase text-[#111]/70">
                  Thank-you message (optional)
                </label>
                <input
                  id="edit-thank-you"
                  type="text"
                  maxLength={240}
                  value={editThankYou}
                  onChange={(e) => {
                    markSettingsDirty();
                    setEditThankYou(e.target.value);
                  }}
                  placeholder="Shown to contributors after payment"
                  className="min-h-[44px] w-full rounded-[12px] border-[2px] border-[#111] bg-white px-3.5 py-2 text-sm text-[#111]"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className={`${BTN_FOREST} px-6 text-xs`}
              >
                {savingSettings && <ButtonSpinner className="h-3.5 w-3.5" />}
                <span>{savingSettings ? "Saving..." : "Save Page Settings"}</span>
              </button>
            </form>
          </div>

          {/* Danger Zone */}
          <div className="rounded-[16px] border-[2px] border-[#DC2626] bg-[#FEF2F2]/85 p-5 shadow-[3px_3px_0_#991B1B] sm:p-6">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#B91C1C]">
              Danger zone
            </div>
            <p className="mt-1 text-sm text-[#111]/75">
              Ending your tree stops new gifts while keeping your history and payouts.
            </p>
            <div className="mt-4">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className={`${BTN_BASE} border border-[#DC2626]/40 bg-white px-4 text-xs text-[#B91C1C] hover:bg-[#FEF2F2]`}
                >
                  End this tree
                </button>
              ) : stats.available_balance_kobo > 0 ||
                payouts.some((p) => p.status === "pending") ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#111]/20 bg-[#FFF6E5] p-3.5">
                  <span className="text-xs font-bold text-[#111]">
                    Withdraw your balance first before ending this tree.
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs font-bold underline cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-[#DC2626]/35 bg-white p-3.5">
                  <span className="text-xs font-bold text-[#111]">
                    New gifts will stop. Your history and payouts are kept.
                  </span>
                  <button
                    type="button"
                    onClick={handleEndTree}
                    className={`${BTN_BASE} bg-[#DC2626] px-4 text-xs text-white hover:bg-[#B91C1C]`}
                  >
                    Yes, end tree
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs font-bold text-[#111]/70 underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
