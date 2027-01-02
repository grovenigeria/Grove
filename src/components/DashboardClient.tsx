"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toPng } from "html-to-image";
import QRCode from "qrcode";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Landmark,
  Share2,
  Trees,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import {
  OwnerPanel,
  type ExtendedOwnerPayload,
  type OwnerBankSummary,
} from "@/components/OwnerPanel";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api-fetch";
import { toastApiError } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicBaseUrl } from "@/lib/public-url";
import { formatNaira } from "@/lib/security";
import { GROWTH_STAGES, resolveTreeGrowth } from "@/lib/growth";
import { formatTreeCountLabel, pluralize } from "@/lib/tree-config";
import {
  SHARE_CARD_ACCENTS,
  SHARE_CARD_TEMPLATES,
} from "@/lib/share-card-types";
import { buildShareCardUrl } from "@/lib/share-card-urls";
import type {
  ItemIconId,
  ShareCardAccent,
  ShareCardTemplate,
  TreeKind,
} from "@/lib/types";

type DashboardTab = "tree" | "share" | "payouts" | "settings";

interface DashboardTree {
  id: string;
  slug: string;
  title: string;
  theme: string;
  kind?: TreeKind;
  itemName?: string;
  itemIcon?: ItemIconId;
  goalAmountKobo?: number | null;
  coverImageUrl?: string | null;
  cardTemplate?: ShareCardTemplate;
  cardAccent?: ShareCardAccent;
  cardCaption?: string | null;
  updatedAt?: string | null;
  totalBoxes: number;
  giftCount: number;
  totalRaisedKobo: number;
  weekRaisedKobo?: number;
  availableBalanceKobo: number;
  recentGifts: Array<{
    id: string;
    giver_name: string;
    is_anonymous: boolean;
    quantity: number;
    amount_kobo: number;
    message: string | null;
    created_at: string;
  }>;
}

const TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: "tree", label: "My tree" },
  { id: "share", label: "Share" },
  { id: "payouts", label: "Payouts" },
  { id: "settings", label: "Settings" },
];

const PRIMARY_CARD =
  "rounded-[16px] border-[2px] border-[#111] bg-white shadow-[3px_3px_0_#111]";
const SECONDARY_CARD =
  "rounded-[16px] border-[1.5px] border-[#111] bg-white";
const BTN_BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] font-body font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF6E5] disabled:pointer-events-none disabled:opacity-50 cursor-pointer";
const BTN_PRIMARY = `${BTN_BASE} border-[2px] border-[#111] bg-[#FF6B35] text-[#111] shadow-[3px_3px_0_#111] hover:bg-[#ff7b4d] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111]`;
const BTN_FOREST = `${BTN_BASE} border-[2px] border-[#111] bg-[#12372A] text-[#FFF6E5] shadow-[3px_3px_0_#111] hover:bg-[#174636] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111]`;
const BTN_SECONDARY = `${BTN_BASE} border-[2px] border-[#111] bg-white text-[#111] shadow-[2px_2px_0_#111] hover:bg-[#FAF6EE] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none`;

function AnimatedStatNumber({
  value,
  format = (n: number) => n.toLocaleString(),
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduced || value === 0) {
      queueMicrotask(() => setDisplay(value));
      return;
    }

    const duration = 220;
    const start = performance.now();
    let raf = 0;

    function tick(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced, value]);

  return <span className="tabular-nums">{format(display)}</span>;
}

export function DashboardClient({ tree: initialTree }: { tree: DashboardTree }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const reducedMotion = useReducedMotion();
  const [treeState, setTreeState] = useState<DashboardTree>(initialTree);
  const [bankSummary, setBankSummary] = useState<OwnerBankSummary>({
    verified: false,
    bankName: "",
    last4: "",
    accountName: "",
  });
  const [minPayoutKobo, setMinPayoutKobo] = useState(50000);
  const [hasSharedLink, setHasSharedLink] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>(() => {
    const qTab = searchParams.get("tab");
    if (qTab === "tree" || qTab === "share" || qTab === "payouts" || qTab === "settings") {
      return qTab;
    }
    return "tree";
  });
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [payoutRequesting, setPayoutRequesting] = useState(false);
  const [badgeVariant, setBadgeVariant] = useState<"full" | "compact">("full");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState<"html" | "md" | null>(null);
  const [loadedShareThumbs, setLoadedShareThumbs] = useState<Record<string, boolean>>({});
  const [cardTemplate, setCardTemplate] = useState<ShareCardTemplate>(
    initialTree.cardTemplate ?? "blocks"
  );
  const normalizeAccent = (val: unknown): ShareCardAccent =>
    val === "plum" || val === "ocean" || val === "charcoal" ? val : "forest";
  const [cardAccent, setCardAccent] = useState<ShareCardAccent>(
    normalizeAccent(initialTree.cardAccent)
  );
  const [cardCaption, setCardCaption] = useState<string>(
    initialTree.cardCaption ?? ""
  );
  const [debouncedCardPreview, setDebouncedCardPreview] = useState<{
    template: ShareCardTemplate;
    accent: ShareCardAccent;
    caption: string;
  }>({
    template: initialTree.cardTemplate ?? "blocks",
    accent: normalizeAccent(initialTree.cardAccent),
    caption: initialTree.cardCaption ?? "",
  });
  const [cardPreviewLoaded, setCardPreviewLoaded] = useState(false);
  const [cardPreviewError, setCardPreviewError] = useState(false);
  const [savingCardStyle, setSavingCardStyle] = useState(false);
  const [cardStyleError, setCardStyleError] = useState<string | null>(null);
  const heroCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setCardPreviewLoaded(false);
      setCardPreviewError(false);
      setLoadedShareThumbs({});
      setDebouncedCardPreview({
        template: cardTemplate,
        accent: cardAccent,
        caption: cardCaption.trim(),
      });
    }, 300);
    return () => clearTimeout(t);
  }, [cardTemplate, cardAccent, cardCaption]);

  const hasUnsavedCardChanges =
    cardTemplate !== (treeState.cardTemplate ?? "blocks") ||
    cardAccent !== normalizeAccent(treeState.cardAccent) ||
    cardCaption.trim() !== (treeState.cardCaption ?? "");

  useEffect(() => {
    const targetUrl = `${getPublicBaseUrl()}/${treeState.slug}`;
    QRCode.toDataURL(targetUrl, {
      width: 320,
      margin: 2,
      color: { dark: "#12372A", light: "#FFF6E5" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [treeState.slug]);

  const treeKind: TreeKind = treeState.kind ?? "gift";
  const growth = resolveTreeGrowth({
    kind: treeKind,
    totalBoxes: treeState.totalBoxes,
    totalRaisedKobo: treeState.totalRaisedKobo,
    goalAmountKobo: treeState.goalAmountKobo,
  });
  const stage = growth.stage;
  const nextStage = growth.nextStage;
  const sharePath = `grove.ng/${treeState.slug}`;
  const itemName = treeState.itemName?.trim() || "Gift box";
  const kindLabel =
    treeKind === "support" ? "Support" : treeKind === "fundraiser" ? "Fundraiser" : "Gift";
  const itemWordPlural =
    treeKind === "support" && itemName.toLowerCase() === "gift box"
      ? "supporters"
      : treeKind === "fundraiser" && itemName.toLowerCase() === "gift box"
        ? "contributions"
        : pluralize(2, itemName).toLowerCase();
  const receivedItemsLabel = formatTreeCountLabel({
    count: treeState.totalBoxes,
    kind: treeKind,
    itemName,
  });
  const weekRaisedKobo = treeState.weekRaisedKobo ?? 0;

  const progressPct = growth.progressPct;
  const boxesToNext = growth.remainingBoxesToNext;

  const urlTab = searchParams.get("tab");

  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const qTab = params.get("tab");
      const hash = window.location.hash.replace("#", "");
      if (qTab === "tree" || qTab === "share" || qTab === "payouts" || qTab === "settings") {
        setActiveTab(qTab);
      } else if (hash === "share" || hash === "payouts" || hash === "settings") {
        setActiveTab(hash);
      } else if (urlTab === "tree" || urlTab === "share" || urlTab === "payouts" || urlTab === "settings") {
        setActiveTab(urlTab);
      } else {
        setActiveTab("tree");
      }
    };
    const onCustomTab = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (next === "tree" || next === "share" || next === "payouts" || next === "settings") {
        setActiveTab(next);
      }
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("hashchange", syncFromUrl);
    window.addEventListener("grove:dashboard-tab", onCustomTab);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("hashchange", syncFromUrl);
      window.removeEventListener("grove:dashboard-tab", onCustomTab);
    };
  }, [urlTab]);

  function selectTab(tab: DashboardTab) {
    setActiveTab(tab);
    window.history.replaceState(null, "", `/dashboard?tab=${tab}`);
    window.dispatchEvent(new CustomEvent("grove:dashboard-tab", { detail: tab }));
  }

  const handleDataSync = useCallback(
    (payload: ExtendedOwnerPayload, bank: OwnerBankSummary) => {
      const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const syncedWeekKobo = payload.gifts.reduce((sum, g) => {
        if (g.status !== "confirmed") return sum;
        const ts = new Date(g.created_at).getTime();
        return Number.isFinite(ts) && ts >= weekCutoff
          ? sum + Number(g.amount_kobo || 0)
          : sum;
      }, 0);

      setTreeState((prev) => ({
        ...prev,
        title: payload.tree.title,
        kind: payload.tree.kind ?? prev.kind,
        itemName: payload.tree.item_name ?? prev.itemName,
        itemIcon: payload.tree.item_icon ?? prev.itemIcon,
        goalAmountKobo:
          payload.tree.goal_amount_kobo !== undefined
            ? payload.tree.goal_amount_kobo
            : prev.goalAmountKobo,
        coverImageUrl:
          payload.tree.cover_image_url !== undefined
            ? payload.tree.cover_image_url
            : prev.coverImageUrl,
        cardTemplate: payload.tree.card_template ?? prev.cardTemplate,
        cardAccent: payload.tree.card_accent ?? prev.cardAccent,
        cardCaption:
          payload.tree.card_caption !== undefined
            ? payload.tree.card_caption
            : prev.cardCaption,
        updatedAt:
          (payload.tree as { updated_at?: string | null }).updated_at ??
          new Date().toISOString(),
        totalBoxes: payload.summary?.totalBoxes ?? payload.totalBoxes ?? prev.totalBoxes,
        giftCount: payload.summary?.giftCount ?? payload.gifts.length,
        weekRaisedKobo: syncedWeekKobo || prev.weekRaisedKobo,
        availableBalanceKobo:
          payload.summary?.availableBalanceKobo ??
          payload.availableBalanceKobo ??
          prev.availableBalanceKobo,
        totalRaisedKobo:
          payload.summary?.totalRaisedKobo ??
          payload.totalRaisedKobo ??
          prev.totalRaisedKobo,
      }));
      if (payload.tree.card_template) {
        setCardTemplate(payload.tree.card_template);
      }
      if (payload.tree.card_accent) {
        setCardAccent(normalizeAccent(payload.tree.card_accent));
      }
      if (payload.tree.card_caption !== undefined) {
        setCardCaption(payload.tree.card_caption ?? "");
      }
      setBankSummary(bank);
      if (payload.summary?.minPayoutKobo) {
        setMinPayoutKobo(payload.summary.minPayoutKobo);
      }
    },
    []
  );

  const handleNoopVisibility = useCallback(() => {}, []);

  const handleCopy = useCallback(async () => {
    const url = `${getPublicBaseUrl()}/${treeState.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setHasSharedLink(true);
    showToast("Link copied!", "success");
    setTimeout(() => setCopied(false), 2000);
  }, [showToast, treeState.slug]);

  async function handleShare() {
    const url = `${getPublicBaseUrl()}/${treeState.slug}`;
    setHasSharedLink(true);
    if (navigator.share) {
      try {
        await navigator.share({
          title: treeState.title,
          text: `Drop a gift box on ${treeState.title}`,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  }

  async function handleDownloadSnapshot() {
    if (!heroCardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(heroCardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `${treeState.slug}-grove-tree.png`;
      link.href = dataUrl;
      link.click();
      showToast("Snapshot downloaded!", "success");
    } catch {
      showToast("Could not generate snapshot image.", "error");
    } finally {
      setDownloading(false);
    }
  }

  async function handleQuickRequestPayout() {
    if (!bankSummary.verified) {
      selectTab("payouts");
      return;
    }
    setPayoutRequesting(true);
    try {
      const res = await apiFetch("/api/payouts/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treeId: treeState.id }),
      });
      if (!res.ok) {
        toastApiError(showToast, res.error, "Could not request payout.");
      } else {
        showToast("Payout requested! Our team will process it shortly.", "success");
        router.refresh();
      }
    } finally {
      setPayoutRequesting(false);
    }
  }

  async function handleSaveShareCard() {
    setSavingCardStyle(true);
    setCardStyleError(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        tree?: {
          card_template?: ShareCardTemplate;
          card_accent?: ShareCardAccent;
          card_caption?: string | null;
        };
      }>(`/api/trees/${treeState.slug}/owner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card_template: cardTemplate,
          card_accent: cardAccent,
          card_caption: cardCaption.trim() || null,
        }),
      });
      if (!res.ok) {
        setCardStyleError(res.error.message || "Could not save share card style.");
        toastApiError(showToast, res.error, "Could not save share card style.");
      } else {
        const savedTpl = res.data.tree?.card_template ?? cardTemplate;
        const savedAcc = res.data.tree?.card_accent ?? cardAccent;
        const savedCap = res.data.tree?.card_caption ?? (cardCaption.trim() || null);
        setCardTemplate(savedTpl);
        setCardAccent(savedAcc);
        setCardCaption(savedCap ?? "");
        setTreeState((prev) => ({
          ...prev,
          cardTemplate: savedTpl,
          cardAccent: savedAcc,
          cardCaption: savedCap,
          updatedAt: new Date().toISOString(),
        }));
        setLoadedShareThumbs({});
        router.refresh();
        showToast("Share card style saved!", "success");
      }
    } finally {
      setSavingCardStyle(false);
    }
  }

  const checklistSteps = [
    {
      id: "bank",
      label: "Add bank details",
      done: bankSummary.verified,
      action: () => selectTab("payouts"),
    },
    {
      id: "share",
      label: "Share your link",
      done: hasSharedLink || treeState.totalBoxes > 0,
      action: () => void handleCopy(),
    },
    {
      id: "gift",
      label: "Get your first box",
      done: treeState.totalBoxes > 0,
      action: () => void handleCopy(),
    },
  ];
  const allChecklistDone = checklistSteps.every((s) => s.done);

  const revealMotion = (delay = 0) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.2, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <div className="space-y-6">
      {/* Title Row */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#111] bg-[#ECF8EF] px-3 py-1 text-xs font-bold text-[#125B33]">
              <Trees className="h-3.5 w-3.5" aria-hidden="true" />
              {kindLabel}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label={`Copy ${sharePath}`}
              className="inline-flex min-h-[32px] max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-[#111] bg-white px-3 py-1 text-xs font-bold text-[#111] hover:bg-[#FAF6EE] cursor-pointer"
            >
              <span className="truncate">{sharePath}</span>
              {copied ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#125B33]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-[#111]/70" aria-hidden="true" />
              )}
            </button>
          </div>
          <h1 className="break-words font-display text-3xl leading-tight text-[#12372A] sm:text-4xl">
            {treeState.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`${BTN_PRIMARY} px-5 text-sm`}
          >
            {copied ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copied ? "Copied!" : "Copy link"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className={`${BTN_SECONDARY} px-4 text-sm`}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share</span>
          </button>

          <Link
            href={`/${treeState.slug}`}
            aria-label="Open public page"
            title="Open public page"
            className={`${BTN_SECONDARY} w-11 px-0`}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Desktop Tab Bar (ONE place under page title; mobile uses fixed bottom tab bar) */}
      <nav
        aria-label="Dashboard sections"
        className={`${SECONDARY_CARD} hidden md:flex items-center gap-1.5 p-1.5`}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`min-h-[44px] rounded-[11px] px-4 text-sm font-bold transition-all active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A] cursor-pointer ${
                active
                  ? "bg-[#12372A] text-[#FFF6E5]"
                  : "text-[#111]/75 hover:bg-[#FFF6E5] hover:text-[#111]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* MY TREE TAB: 8/4 two-column on desktop; tablet payout-first; mobile hero-first */}
      <div
        className={
          activeTab === "tree"
            ? "grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
            : "hidden"
        }
      >
        {/* Left Column (8/12 on desktop; 1st on mobile, 2nd on tablet) */}
        <div className="order-1 min-w-0 space-y-6 md:order-2 lg:order-1 lg:col-span-8">
          {/* Hero Card (PRIMARY): 4:3 stage image + stage markers */}
          <motion.section
            ref={heroCardRef}
            {...revealMotion(0)}
            className={`${PRIMARY_CARD} overflow-hidden p-5 sm:p-6`}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[14px] border-[1.5px] border-[#111] bg-[#FFF6E5] sm:w-[45%]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={stage.artSrc}
                  alt={`${stage.name} stage illustration`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full border-[1.5px] border-[#111] bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#12372A]">
                  Stage {stage.stageNumber}: {stage.name}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-hand text-lg text-[#FF6B35]">
                    Stage {stage.stageNumber} of 8
                  </span>
                  <span className="text-xs font-bold tabular-nums text-[#111]/70">
                    {receivedItemsLabel} received
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-3xl text-[#12372A]">
                    {stage.name}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#111]/75">
                    {growth.isFundraiserGoalMode
                      ? growth.goalReached
                        ? "Goal reached — 100% funded"
                        : nextStage
                          ? `${growth.goalPercent}% of goal · ${growth.remainingPercentToNext}% more to reach ${nextStage.name}`
                          : `${growth.goalPercent}% of goal`
                      : nextStage
                        ? `${boxesToNext.toLocaleString()} more ${
                            boxesToNext === 1
                              ? pluralize(1, itemName).toLowerCase()
                              : itemWordPlural
                          } to reach ${nextStage.name}`
                        : "Fully grown — still growing with every contribution"}
                  </p>
                </div>

                {/* Thick Progress Bar with 8 Stage Markers */}
                <div className="space-y-1.5 pt-1">
                  <div
                    role="progressbar"
                    aria-valuenow={progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Growth progress to next stage"
                    className="relative h-4 w-full overflow-hidden rounded-full border-[1.5px] border-[#111] bg-[#FFF6E5]"
                  >
                    <div
                      className="h-full rounded-full bg-[#7BD389] transition-all duration-300 motion-reduce:transition-none"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between px-0.5" aria-hidden="true">
                    {GROWTH_STAGES.map((s) => {
                      const reached = growth.isFundraiserGoalMode
                        ? stage.stageNumber >= s.stageNumber
                        : treeState.totalBoxes >= s.minBoxes;
                      return (
                        <span
                          key={s.stageNumber}
                          title={`${s.name} (${s.minBoxes})`}
                          className={`h-2 w-2 rounded-full border border-[#111] ${
                            reached ? "bg-[#12372A]" : "bg-[#FFF6E5]"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Stats Strip (ONE SECONDARY card, inline figures, no Balance stat) */}
          <motion.section
            {...revealMotion(0.05)}
            aria-label="Tree statistics"
            className={`${SECONDARY_CARD} p-4 sm:p-5`}
          >
            <div
              className={`grid grid-cols-1 gap-4 sm:divide-x sm:divide-[#111]/15 ${
                weekRaisedKobo > 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"
              }`}
            >
              {weekRaisedKobo > 0 && (
                <div className="sm:pr-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#111]/60">
                    Received this week
                  </div>
                  <div className="mt-1 font-display text-2xl text-[#12372A]">
                    <AnimatedStatNumber value={weekRaisedKobo} format={formatNaira} />
                  </div>
                </div>
              )}

              <div className={weekRaisedKobo > 0 ? "sm:px-4" : "sm:pr-4"}>
                <div className="text-xs font-bold uppercase tracking-wide text-[#111]/60">
                  Total received
                </div>
                <div className="mt-1 font-display text-2xl text-[#12372A]">
                  <AnimatedStatNumber
                    value={treeState.totalRaisedKobo}
                    format={formatNaira}
                  />
                </div>
              </div>

              <div className="sm:pl-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[#111]/60">
                  {itemWordPlural} received
                </div>
                <div className="mt-1 font-display text-2xl text-[#12372A]">
                  <AnimatedStatNumber value={treeState.totalBoxes} />
                </div>
              </div>
            </div>
          </motion.section>

          {/* Recent Activity (SECONDARY) */}
          <motion.div {...revealMotion(0.1)}>
            <OwnerPanel
              slug={treeState.slug}
              treeContainerRef={heroCardRef}
              onVisibilityChanged={handleNoopVisibility}
              activeTab="tree"
              hideTopStats
              hideShareActions
              onDataSync={handleDataSync}
              onCopyLink={handleCopy}
            />
          </motion.div>
        </div>

        {/* Right Column (4/12 sticky on desktop; 2nd on mobile, 1st on tablet) */}
        <aside className="order-2 min-w-0 space-y-5 md:order-1 lg:order-2 lg:col-span-4 lg:sticky lg:top-24">
          {/* Payout Card (PRIMARY) */}
          <motion.section {...revealMotion(0.06)} className={`${PRIMARY_CARD} space-y-4 p-5`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[#111]/60">
                  Available balance
                </div>
                <div className="mt-1 font-display text-3xl text-[#12372A] tabular-nums">
                  {formatNaira(treeState.availableBalanceKobo)}
                </div>
              </div>
              {bankSummary.verified && (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#111] bg-[#ECF8EF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#125B33]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Verified
                </span>
              )}
            </div>

            {bankSummary.verified ? (
              <div className="flex items-center justify-between gap-2 rounded-[12px] border-[1.5px] border-[#111]/20 bg-[#FFF6E5]/70 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#111]">
                    {bankSummary.bankName} · ****{bankSummary.last4}
                  </div>
                  {bankSummary.accountName && (
                    <div className="mt-0.5 truncate font-medium text-[#12372A]">
                      {bankSummary.accountName}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => selectTab("payouts")}
                  className="shrink-0 font-bold text-[#12372A] underline hover:opacity-80 cursor-pointer"
                >
                  Change bank
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => selectTab("payouts")}
                className={`${BTN_SECONDARY} w-full px-4 text-xs`}
              >
                <Landmark className="h-4 w-4 text-[#12372A]" aria-hidden="true" />
                <span>Add your bank account</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleQuickRequestPayout()}
              disabled={
                payoutRequesting ||
                !bankSummary.verified ||
                treeState.availableBalanceKobo < minPayoutKobo
              }
              className={`${BTN_PRIMARY} w-full px-4 text-sm`}
            >
              {payoutRequesting
                ? "Requesting..."
                : `Request payout (${formatNaira(treeState.availableBalanceKobo)})`}
            </button>

            <p className="text-xs font-medium text-[#111]/65">
              {!bankSummary.verified
                ? "Verify your bank account to request a payout."
                : treeState.availableBalanceKobo < minPayoutKobo
                  ? `Minimum payout is ${formatNaira(minPayoutKobo)}.`
                  : "Payouts are sent manually, usually within 24 hours."}
            </p>
          </motion.section>

          {/* Share Card (SECONDARY: QR preview, Copy link, Download snapshot) */}
          <motion.section {...revealMotion(0.1)} className={`${SECONDARY_CARD} space-y-3 p-5`}>
            <h2 className="font-display text-xl text-[#12372A]">Share</h2>
            <div className="flex items-center justify-center rounded-[12px] border-[1.5px] border-[#111]/20 bg-[#FFF6E5]/70 p-3">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${sharePath}`}
                  className="h-28 w-28 rounded-[8px] border border-[#111]/15"
                />
              ) : (
                <div className="h-28 w-28 rounded-[8px] bg-[#F2E5CC]" />
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className={`${BTN_SECONDARY} px-3 text-xs`}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copied ? "Copied!" : "Copy link"}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadSnapshot()}
                disabled={downloading}
                className={`${BTN_FOREST} px-3 text-xs`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{downloading ? "Saving..." : "Download snapshot"}</span>
              </button>
            </div>
          </motion.section>

          {/* Get started checklist (SECONDARY, collapses when complete) */}
          {!allChecklistDone && (
            <motion.section
              {...revealMotion(0.14)}
              className={`${SECONDARY_CARD} space-y-3 p-5`}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-[#12372A]">Get started</h2>
                <span className="font-hand text-base text-[#FF6B35]">
                  {checklistSteps.filter((s) => s.done).length}/3
                </span>
              </div>
              <ul className="space-y-2">
                {checklistSteps.map((step) => (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={step.action}
                      disabled={step.done}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[10px] border-[1.5px] px-3 py-2 text-left text-xs font-bold transition-colors ${
                        step.done
                          ? "border-[#12372A]/25 bg-[#ECF8EF]/60 text-[#125B33] line-through opacity-75"
                          : "border-[#111]/25 bg-[#FFF6E5]/60 text-[#111] hover:bg-[#FFF6E5] cursor-pointer"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            step.done
                              ? "border-[#12372A] bg-[#12372A] text-white"
                              : "border-[#111]/30 bg-white"
                          }`}
                        >
                          {step.done && <Check className="h-3 w-3" />}
                        </span>
                        <span>{step.label}</span>
                      </span>
                      {!step.done && (
                        <ArrowRight className="h-3.5 w-3.5 text-[#111]/55" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </motion.section>
          )}
        </aside>
      </div>

      {/* SHARE TAB (kept mounted via hidden for instant tab switches) */}
      <div className={activeTab === "share" ? "space-y-6" : "hidden"}>
        {/* Slim link + snapshot bar */}
        <section className={`${SECONDARY_CARD} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5`}>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={`Copy ${sharePath}`}
            className="inline-flex min-h-[44px] min-w-0 items-center justify-between gap-2 rounded-[12px] border-[1.5px] border-[#111]/25 bg-[#FFF6E5]/70 px-3.5 py-2 font-mono text-xs font-bold text-[#12372A] hover:bg-[#FFF6E5] sm:flex-1 cursor-pointer"
          >
            <span className="truncate">{sharePath}</span>
            {copied ? (
              <Check className="h-4 w-4 shrink-0 text-[#125B33]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadSnapshot()}
            disabled={downloading}
            className={`${BTN_FOREST} w-full shrink-0 px-5 text-sm sm:w-auto`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{downloading ? "Exporting..." : "Download snapshot"}</span>
          </button>
        </section>

        {/* Share Card Style Customizer + Live Story Preview */}
        <section className={`${PRIMARY_CARD} space-y-5 p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl text-[#12372A]">Share card</h2>
              <p className="mt-0.5 text-xs text-[#111]/65">
                Pick a template, accent colour, and optional caption for your share cards.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasUnsavedCardChanges ? (
                <span className="inline-flex items-center rounded-full border-[1.5px] border-[#111] bg-[#FFE27A] px-3 py-1 text-xs font-bold text-[#111]">
                  Unsaved changes
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border-[1.5px] border-[#12372A]/25 bg-[#ECF8EF] px-3 py-1 text-xs font-bold text-[#125B33]">
                  Saved
                </span>
              )}
              <button
                type="button"
                disabled={savingCardStyle}
                onClick={() => void handleSaveShareCard()}
                className={`${BTN_PRIMARY} px-4 text-xs`}
              >
                {savingCardStyle ? "Saving..." : "Save share card"}
              </button>
            </div>
          </div>

          {cardStyleError && (
            <div
              role="alert"
              className="rounded-[12px] border-[1.5px] border-[#DC2626] bg-[#FEF2F2] px-4 py-2.5 text-xs font-bold text-[#991B1B]"
            >
              {cardStyleError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
            <div className="min-w-0 space-y-5">
              {/* Template Picker */}
              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wide text-[#111]/70">
                  Template
                </span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {SHARE_CARD_TEMPLATES.map((tpl) => {
                    const selected = cardTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setCardTemplate(tpl.id)}
                        className={`flex items-start gap-3 rounded-[14px] border-[2px] p-3 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-[#12372A] bg-[#FFF5E1] shadow-[3px_3px_0_#12372A]"
                            : "border-[#111]/25 bg-white hover:border-[#111]/50"
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className="flex h-14 w-10 shrink-0 flex-col overflow-hidden rounded-[6px] border border-[#111]"
                        >
                          {tpl.id === "blocks" ? (
                            <>
                              <div className="h-4 w-full bg-[#12372A]" />
                              <div className="flex-1 bg-[#FFF5E1]" />
                              <div className="h-3 w-full bg-[#FF6B35]" />
                            </>
                          ) : (
                            <>
                              <div className="flex-1 bg-[#7BD389]" />
                              <div className="h-6 w-full bg-[#12372A]" />
                            </>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#12372A]">{tpl.label}</div>
                          <div className="mt-0.5 text-xs text-[#111]/70">
                            {tpl.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Colour Swatches */}
              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wide text-[#111]/70">
                  Accent colour
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {(Object.keys(SHARE_CARD_ACCENTS) as ShareCardAccent[]).map((key) => {
                    const acc = SHARE_CARD_ACCENTS[key];
                    const selected = cardAccent === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-label={`Select ${acc.label} accent`}
                        aria-pressed={selected}
                        onClick={() => setCardAccent(key)}
                        className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border-[2px] px-3.5 text-xs font-bold transition-all cursor-pointer ${
                          selected
                            ? "border-[#111] bg-[#FFF5E1] shadow-[2px_2px_0_#111]"
                            : "border-[#111]/25 bg-white hover:border-[#111]/50"
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-[#111]"
                          style={{ backgroundColor: acc.hex }}
                        />
                        <span>{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Caption Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-[#111]/70">
                  <label htmlFor="share-card-caption">Caption (optional)</label>
                  <span className="tabular-nums">{cardCaption.length}/60</span>
                </div>
                <input
                  id="share-card-caption"
                  type="text"
                  maxLength={60}
                  value={cardCaption}
                  onChange={(e) => setCardCaption(e.target.value)}
                  placeholder="Short line under the headline..."
                  className="w-full rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5]/40 px-3.5 py-2.5 text-sm font-medium text-[#111] focus:outline-none focus:ring-2 focus:ring-[#12372A]"
                />
              </div>
            </div>

            {/* Live Story Preview */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#111]/65">
                Live Story Preview
              </span>
              <div className="relative aspect-[9/16] w-[200px] overflow-hidden rounded-[14px] border-[2px] border-[#111] bg-[#FFF5E1] shadow-[3px_3px_0_#111]">
                {!cardPreviewLoaded && !cardPreviewError && (
                  <Skeleton
                    variant="block"
                    className="absolute inset-0 h-full w-full rounded-none border-0"
                  />
                )}
                {cardPreviewError ? (
                  <div className="flex h-full items-center justify-center p-4 text-center text-xs font-bold text-[#991B1B]">
                    Could not load preview.
                  </div>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={buildShareCardUrl({
                      slug: treeState.slug,
                      format: "story",
                      width: 360,
                      template: debouncedCardPreview.template,
                      accent: debouncedCardPreview.accent,
                      caption: debouncedCardPreview.caption,
                      coverImageUrl: treeState.coverImageUrl,
                      title: treeState.title,
                      stageNumber: stage.stageNumber,
                      kind: treeKind,
                      updatedAt: treeState.updatedAt,
                    })}
                    alt="Live Story card preview"
                    onLoad={() => setCardPreviewLoaded(true)}
                    onError={() => {
                      setCardPreviewLoaded(true);
                      setCardPreviewError(true);
                    }}
                    className={`h-full w-full object-cover transition-opacity duration-200 ${
                      cardPreviewLoaded ? "opacity-100" : "opacity-0"
                    }`}
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Share Card Previews (lazy-loaded thumbnails with skeletons) */}
        <section className={`${SECONDARY_CARD} space-y-4 p-5 sm:p-6`}>
          <div>
            <h2 className="font-display text-2xl text-[#12372A]">Share Card Previews</h2>
            <p className="mt-0.5 text-xs text-[#111]/65">
              Download ready-to-post cards for WhatsApp Status, X, or Instagram Stories.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                format: "og",
                label: "Link Preview (1200×630)",
                aspectClass: "aspect-[1.91/1] w-full",
              },
              {
                format: "story",
                label: "Story Card (1080×1920)",
                aspectClass: "aspect-[9/16] h-44 mx-auto",
              },
              {
                format: "square",
                label: "Square Post (1080×1080)",
                aspectClass: "aspect-square h-44 mx-auto",
              },
            ].map((card) => {
              const thumbSrc = buildShareCardUrl({
                slug: treeState.slug,
                format: card.format as "og" | "story" | "square",
                width: 360,
                template: debouncedCardPreview.template,
                accent: debouncedCardPreview.accent,
                caption: debouncedCardPreview.caption,
                coverImageUrl: treeState.coverImageUrl,
                title: treeState.title,
                stageNumber: stage.stageNumber,
                kind: treeKind,
                updatedAt: treeState.updatedAt,
              });
              const downloadSrc = buildShareCardUrl({
                slug: treeState.slug,
                format: card.format as "og" | "story" | "square",
                template: debouncedCardPreview.template,
                accent: debouncedCardPreview.accent,
                caption: debouncedCardPreview.caption,
                coverImageUrl: treeState.coverImageUrl,
                title: treeState.title,
                stageNumber: stage.stageNumber,
                kind: treeKind,
                updatedAt: treeState.updatedAt,
              });
              const isLoaded = Boolean(loadedShareThumbs[card.format]);
              return (
                <div
                  key={card.format}
                  className="flex min-w-0 flex-col justify-between gap-3 rounded-[14px] border-[1.5px] border-[#111]/20 bg-[#FFF6E5]/55 p-3.5"
                >
                  <div className="flex min-h-[176px] items-center justify-center">
                    <div
                      className={`relative overflow-hidden rounded-[10px] border-[1.5px] border-[#111] bg-white ${card.aspectClass}`}
                    >
                      {!isLoaded && (
                        <Skeleton variant="block" className="absolute inset-0 h-full w-full border-0 rounded-none" />
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbSrc}
                        alt={card.label}
                        loading="lazy"
                        onLoad={() =>
                          setLoadedShareThumbs((prev) => ({ ...prev, [card.format]: true }))
                        }
                        className={`h-full w-full object-cover transition-opacity duration-200 ${
                          isLoaded ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-center text-xs font-bold text-[#111]/75">
                      {card.label}
                    </div>
                    <a
                      href={downloadSrc}
                      download={`${treeState.slug}-${card.format}.png`}
                      className={`${BTN_SECONDARY} w-full px-3 text-xs`}
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Download</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Embeddable Animated Button + QR Code (PRIMARY_CARD) */}
        <section className={`${PRIMARY_CARD} space-y-5 p-5 sm:p-6`}>
          <div>
            <h2 className="font-display text-2xl text-[#12372A]">
              Embeddable Button &amp; QR Code
            </h2>
            <p className="mt-0.5 text-xs text-[#111]/65">
              Select a button style to copy its embed code for your website, Notion, or README.
            </p>
          </div>

          {(() => {
            const origin = getPublicBaseUrl();
            const pageUrl = `${origin}/${treeState.slug}`;
            const stdPath = `/badge/${treeState.slug}.svg`;
            const compactPath = `/badge/${treeState.slug}.svg?variant=compact`;
            const badgePath = badgeVariant === "compact" ? compactPath : stdPath;
            const badgeUrl = `${origin}${badgePath}`;
            const htmlSnippet = `<a href="${pageUrl}" target="_blank" rel="noopener noreferrer"><img src="${badgeUrl}" alt="${treeState.title} on Grove" /></a>`;
            const mdSnippet = `[![${treeState.title} on Grove](${badgeUrl})](${pageUrl})`;

            return (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-start">
                <div className="min-w-0 space-y-4">
                  {/* Side-by-side Preview area on cream surface */}
                  <div className="rounded-[14px] border-[1.5px] border-[#111]/25 bg-[#FFF6E5] p-4 space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111]/65">
                      Preview
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setBadgeVariant("full")}
                        aria-pressed={badgeVariant === "full"}
                        className={`flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[12px] border-[2px] p-3 transition-colors cursor-pointer ${
                          badgeVariant === "full"
                            ? "border-[#12372A] bg-white"
                            : "border-[#111]/20 bg-white/60 hover:bg-white"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={stdPath}
                          alt="Standard Grove embed badge preview"
                          className="max-w-full h-auto"
                        />
                        <span className="text-[11px] font-bold text-[#12372A]">
                          Standard {badgeVariant === "full" ? "(Selected)" : ""}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBadgeVariant("compact")}
                        aria-pressed={badgeVariant === "compact"}
                        className={`flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[12px] border-[2px] p-3 transition-colors cursor-pointer ${
                          badgeVariant === "compact"
                            ? "border-[#12372A] bg-white"
                            : "border-[#111]/20 bg-white/60 hover:bg-white"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={compactPath}
                          alt="Compact Pay with Grove badge preview"
                          className="max-w-full h-auto"
                        />
                        <span className="text-[11px] font-bold text-[#12372A]">
                          Pay with Grove {badgeVariant === "compact" ? "(Selected)" : ""}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* HTML Snippet */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold uppercase text-[#111]/65">
                      HTML snippet
                    </span>
                    <div className="relative rounded-[12px] border-[1.5px] border-[#111]/25 bg-[#FAF6EE]">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(htmlSnippet);
                          setCopiedSnippet("html");
                          showToast("HTML snippet copied!", "success");
                          setTimeout(() => setCopiedSnippet(null), 2000);
                        }}
                        className="absolute right-2 top-2 inline-flex min-h-[30px] items-center gap-1 rounded-[8px] border-[1.5px] border-[#111] bg-white px-2.5 text-[11px] font-bold text-[#111] hover:bg-[#FFF6E5] cursor-pointer"
                      >
                        {copiedSnippet === "html" ? (
                          <Check className="h-3 w-3 text-[#125B33]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{copiedSnippet === "html" ? "Copied" : "Copy"}</span>
                      </button>
                      <pre className="scroll-neat overflow-x-auto whitespace-pre-wrap break-all p-3 pr-20 font-mono text-[11px] leading-relaxed text-[#111]">
                        {htmlSnippet}
                      </pre>
                    </div>
                  </div>

                  {/* Markdown Snippet */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold uppercase text-[#111]/65">
                      Markdown snippet
                    </span>
                    <div className="relative rounded-[12px] border-[1.5px] border-[#111]/25 bg-[#FAF6EE]">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(mdSnippet);
                          setCopiedSnippet("md");
                          showToast("Markdown snippet copied!", "success");
                          setTimeout(() => setCopiedSnippet(null), 2000);
                        }}
                        className="absolute right-2 top-2 inline-flex min-h-[30px] items-center gap-1 rounded-[8px] border-[1.5px] border-[#111] bg-white px-2.5 text-[11px] font-bold text-[#111] hover:bg-[#FFF6E5] cursor-pointer"
                      >
                        {copiedSnippet === "md" ? (
                          <Check className="h-3 w-3 text-[#125B33]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{copiedSnippet === "md" ? "Copied" : "Copy"}</span>
                      </button>
                      <pre className="scroll-neat overflow-x-auto whitespace-pre-wrap break-all p-3 pr-20 font-mono text-[11px] leading-relaxed text-[#111]">
                        {mdSnippet}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* Fixed-width 240px QR Card on desktop, full width below snippets on mobile */}
                <div className="flex w-full min-w-0 flex-col items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-[#111]/25 bg-[#FFF6E5]/70 p-4 text-center lg:w-[240px]">
                  <div className="text-xs font-bold uppercase text-[#111]/65">QR Code</div>
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`QR code for ${sharePath}`}
                      className="h-40 w-40 max-w-full rounded-[10px] border-[1.5px] border-[#111]/20"
                    />
                  ) : (
                    <div className="h-40 w-40 rounded-[10px] bg-[#F2E5CC]" />
                  )}
                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download={`${treeState.slug}-qr.png`}
                      className={`${BTN_SECONDARY} w-full px-3 text-xs`}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download QR</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })()}
        </section>
      </div>

      {/* Keep OwnerPanel mounted on payouts/settings tabs so switching is instant without refetching */}
      <div className={activeTab === "payouts" || activeTab === "settings" ? "" : "hidden"}>
        <OwnerPanel
          slug={treeState.slug}
          treeContainerRef={heroCardRef}
          onVisibilityChanged={handleNoopVisibility}
          activeTab={activeTab === "payouts" || activeTab === "settings" ? activeTab : "payouts"}
          hideTopStats
          hideShareActions
          onDataSync={handleDataSync}
          onCopyLink={handleCopy}
        />
      </div>
    </div>
  );
}
