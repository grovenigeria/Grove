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
import { formatNaira } from "@/lib/security";
import { getGrowthStage, getNextGrowthStage } from "@/lib/growth";

type DashboardTab = "tree" | "share" | "payouts" | "settings";

interface DashboardTree {
  id: string;
  slug: string;
  title: string;
  theme: string;
  totalBoxes: number;
  giftCount: number;
  totalRaisedKobo: number;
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
  const heroCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const appOrigin =
      typeof window !== "undefined" ? window.location.origin : "https://grove.ng";
    const targetUrl = `${appOrigin}/${treeState.slug}`;
    QRCode.toDataURL(targetUrl, {
      width: 320,
      margin: 2,
      color: { dark: "#12372A", light: "#FFF6E5" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [treeState.slug]);

  const stage = getGrowthStage(treeState.totalBoxes);
  const nextStage = getNextGrowthStage(treeState.totalBoxes);
  const sharePath = `grove.ng/${treeState.slug}`;

  const progressPct = nextStage
    ? Math.min(
        100,
        Math.max(
          4,
          Math.round(
            ((treeState.totalBoxes - stage.minBoxes) /
              Math.max(1, nextStage.minBoxes - stage.minBoxes)) *
              100
          )
        )
      )
    : 100;
  const boxesToNext = nextStage
    ? Math.max(0, nextStage.minBoxes - treeState.totalBoxes)
    : 0;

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
      setTreeState((prev) => ({
        ...prev,
        title: payload.tree.title,
        totalBoxes: payload.summary?.totalBoxes ?? payload.totalBoxes ?? prev.totalBoxes,
        giftCount: payload.summary?.giftCount ?? payload.gifts.length,
        availableBalanceKobo:
          payload.summary?.availableBalanceKobo ??
          payload.availableBalanceKobo ??
          prev.availableBalanceKobo,
        totalRaisedKobo:
          payload.summary?.totalRaisedKobo ??
          payload.totalRaisedKobo ??
          prev.totalRaisedKobo,
      }));
      setBankSummary(bank);
      if (payload.summary?.minPayoutKobo) {
        setMinPayoutKobo(payload.summary.minPayoutKobo);
      }
    },
    []
  );

  const handleNoopVisibility = useCallback(() => {}, []);

  const handleCopy = useCallback(async () => {
    const url = `${window.location.origin}/${treeState.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setHasSharedLink(true);
    showToast("Link copied!", "success");
    setTimeout(() => setCopied(false), 2000);
  }, [showToast, treeState.slug]);

  async function handleShare() {
    const url = `${window.location.origin}/${treeState.slug}`;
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
      const res = await fetch("/api/payouts/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treeId: treeState.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not request payout.", "error");
      } else {
        showToast("Payout requested! Our team will process it shortly.", "success");
        router.refresh();
      }
    } finally {
      setPayoutRequesting(false);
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
      {/* Page Header */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#12372A]/25 bg-[#ECF8EF] px-3 py-1 text-xs font-bold text-[#125B33]">
              <Trees className="h-3.5 w-3.5" aria-hidden="true" />
              Stage {stage.stageNumber}: {stage.name}
            </span>
            <span className="max-w-full truncate rounded-full border border-[#111]/20 bg-white px-3 py-1 text-xs font-bold text-[#111]/80">
              {sharePath}
            </span>
          </div>
          <h1 className="break-words font-display text-3xl leading-tight text-[#12372A] sm:text-4xl">
            {treeState.title}
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`${BTN_SECONDARY} px-4 text-sm`}
          >
            {copied ? (
              <Check className="h-4 w-4 text-[#125B33]" aria-hidden="true" />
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
            className={`${BTN_PRIMARY} col-span-2 px-5 text-sm sm:col-span-1`}
          >
            <span>View public tree</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Desktop Tab Bar (hidden on mobile <768px — mobile uses AppShell bottom bar) */}
      <nav
        aria-label="Dashboard sections"
        className="hidden md:flex items-center gap-1.5 rounded-[16px] border-[2px] border-[#111] bg-white p-1.5 shadow-[3px_3px_0_#111]"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`min-h-[40px] rounded-[10px] px-4 text-sm font-bold transition-all active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A] cursor-pointer ${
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

      {/* MY TREE TAB: Two-column layout on desktop, stacked on mobile (kept mounted via hidden for instant tab switches) */}
      <div
        className={
          activeTab === "tree"
            ? "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start"
            : "hidden"
        }
      >
          {/* Left Column (Wide) */}
          <div className="min-w-0 space-y-6">
            {/* Hero Card: Current Stage Illustration + Progress Bar */}
            <motion.section
              ref={heroCardRef}
              {...revealMotion(0)}
              className={`${PRIMARY_CARD} overflow-hidden p-5 sm:p-6`}
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="relative mx-auto h-44 w-44 shrink-0 overflow-hidden rounded-[14px] border border-[#111]/15 bg-[#FFF6E5] sm:mx-0 sm:h-40 sm:w-40">
                  <img
                    src={stage.artSrc}
                    alt={`${stage.name} stage illustration`}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-hand text-lg text-[#FF6B35]">
                      Stage {stage.stageNumber} of 8
                    </span>
                    <span className="text-xs font-bold tabular-nums text-[#111]/65">
                      {treeState.totalBoxes.toLocaleString()}{" "}
                      {treeState.totalBoxes === 1 ? "box" : "boxes"}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-2xl text-[#12372A]">
                      {stage.name}
                    </h2>
                    <p className="mt-0.5 text-sm text-[#111]/70">
                      {nextStage
                        ? `${boxesToNext.toLocaleString()} more ${
                            boxesToNext === 1 ? "box" : "boxes"
                          } to reach ${nextStage.name}`
                        : "Fully grown — still growing with every box"}
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div
                      role="progressbar"
                      aria-valuenow={progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Growth progress to next stage"
                      className="h-3 w-full overflow-hidden rounded-full border border-[#111]/20 bg-[#FFF6E5]"
                    >
                      <div
                        className="h-full rounded-full bg-[#7BD389] transition-all duration-300 motion-reduce:transition-none"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Stat Strip (3 metrics, single card level) */}
            <motion.section
              {...revealMotion(0.05)}
              aria-label="Tree statistics"
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <div className="rounded-[14px] border border-[#111]/20 bg-white p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[#111]/60">
                  Boxes received
                </div>
                <div className="mt-1 font-display text-2xl text-[#12372A]">
                  <AnimatedStatNumber value={treeState.totalBoxes} />
                </div>
              </div>

              <div className="rounded-[14px] border-[1.5px] border-[#111] bg-[#7BD389] p-4 shadow-[3px_3px_0_#111]">
                <div className="text-xs font-bold uppercase tracking-wide text-[#111]/75">
                  Balance
                </div>
                <div className="mt-1 font-display text-2xl text-[#111]">
                  <AnimatedStatNumber
                    value={treeState.availableBalanceKobo}
                    format={formatNaira}
                  />
                </div>
              </div>

              <div className="rounded-[14px] border border-[#111]/20 bg-white p-4">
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
            </motion.section>

            {/* Recent Gifts Timeline */}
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

          {/* Right Column (Narrow, Sticky on Desktop) */}
          <aside className="min-w-0 space-y-6 lg:sticky lg:top-24">
            {/* Payout Card */}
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
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#12372A]/25 bg-[#ECF8EF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#125B33]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </span>
                )}
              </div>

              {bankSummary.verified ? (
                <div className="rounded-[12px] border border-[#111]/15 bg-[#FFF6E5]/70 px-3.5 py-2.5 text-xs">
                  <div className="font-bold text-[#111]">
                    {bankSummary.bankName} · ****{bankSummary.last4}
                  </div>
                  {bankSummary.accountName && (
                    <div className="mt-0.5 font-medium text-[#12372A]">
                      {bankSummary.accountName}
                    </div>
                  )}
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
                  : `Request Payout (${formatNaira(treeState.availableBalanceKobo)})`}
              </button>

              <p className="text-xs text-[#111]/60">
                Minimum payout is {formatNaira(minPayoutKobo)}.
              </p>
            </motion.section>

            {/* Share Card */}
            <motion.section {...revealMotion(0.1)} className={`${PRIMARY_CARD} space-y-3 p-5`}>
              <h2 className="font-display text-xl text-[#12372A]">Share your tree</h2>
              <div className="truncate rounded-[10px] border border-[#111]/15 bg-[#FFF6E5]/70 px-3 py-2 font-mono text-xs font-bold text-[#12372A]">
                {sharePath}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className={`${BTN_SECONDARY} px-3 text-xs`}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copied ? "Copied!" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadSnapshot()}
                  disabled={downloading}
                  className={`${BTN_FOREST} px-3 text-xs`}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{downloading ? "Saving..." : "Snapshot"}</span>
                </button>
              </div>
            </motion.section>

            {/* First-Steps Checklist (hides automatically when all done) */}
            {!allChecklistDone && (
              <motion.section
                {...revealMotion(0.14)}
                className="rounded-[14px] border border-[#111]/20 bg-white p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg text-[#12372A]">First steps</h2>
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
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-left text-xs font-bold transition-colors ${
                          step.done
                            ? "border-[#12372A]/20 bg-[#ECF8EF]/60 text-[#125B33] line-through opacity-75"
                            : "border-[#111]/20 bg-[#FFF6E5]/60 text-[#111] hover:bg-[#FFF6E5] cursor-pointer"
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
          <section className={`${PRIMARY_CARD} space-y-5 p-5 sm:p-6`}>
            <div>
              <h2 className="font-display text-2xl text-[#12372A]">Share your tree</h2>
              <p className="mt-1 text-sm text-[#111]/65">
                Send your link to friends, family, or supporters so they can drop gift boxes.
              </p>
            </div>

            <div className="rounded-[12px] border border-[#111]/20 bg-[#FFF6E5]/70 px-4 py-3 font-mono text-sm font-bold text-[#12372A]">
              {sharePath}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className={`${BTN_SECONDARY} px-5 text-sm`}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>{copied ? "Copied!" : "Copy link"}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className={`${BTN_FOREST} px-5 text-sm`}
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadSnapshot()}
                disabled={downloading}
                className={`${BTN_PRIMARY} px-5 text-sm`}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{downloading ? "Exporting..." : "Download snapshot"}</span>
              </button>
            </div>
          </section>

          <section className={`${PRIMARY_CARD} space-y-4 p-5 sm:p-6`}>
            <div>
              <h3 className="font-display text-xl text-[#12372A]">Share Card Previews</h3>
              <p className="text-xs text-[#111]/60">
                Download ready-to-post cards for WhatsApp Status, X, or Instagram Stories.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { format: "og", label: "Link Preview (1200×630)" },
                { format: "story", label: "Story Card (1080×1920)" },
                { format: "square", label: "Square Post (1080×1080)" },
              ].map((card) => (
                <a
                  key={card.format}
                  href={`/api/trees/${treeState.slug}/share?format=${card.format}`}
                  download={`${treeState.slug}-${card.format}.png`}
                  className={`${BTN_SECONDARY} justify-between px-4 text-xs`}
                >
                  <span>{card.label}</span>
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </section>

          {/* Embeddable Animated Button + QR Download */}
          <section className={`${PRIMARY_CARD} space-y-5 p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl text-[#12372A]">
                  Embeddable Button &amp; QR Code
                </h3>
                <p className="text-xs text-[#111]/60">
                  Add an animated Grove button to your website, Notion, GitHub README, or blog.
                </p>
              </div>
              <div className="inline-flex rounded-[10px] border border-[#111]/20 bg-[#FFF6E5] p-0.5">
                <button
                  type="button"
                  onClick={() => setBadgeVariant("full")}
                  className={`min-h-[34px] rounded-[8px] px-3 text-xs font-bold cursor-pointer ${
                    badgeVariant === "full" ? "bg-white text-[#12372A]" : "text-[#111]/65"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setBadgeVariant("compact")}
                  className={`min-h-[34px] rounded-[8px] px-3 text-xs font-bold cursor-pointer ${
                    badgeVariant === "compact" ? "bg-white text-[#12372A]" : "text-[#111]/65"
                  }`}
                >
                  Pay with Grove
                </button>
              </div>
            </div>

            {(() => {
              const origin =
                typeof window !== "undefined" ? window.location.origin : "https://grove.ng";
              const pageUrl = `${origin}/${treeState.slug}`;
              const badgePath =
                badgeVariant === "compact"
                  ? `/badge/${treeState.slug}.svg?variant=compact`
                  : `/badge/${treeState.slug}.svg`;
              const badgeUrl = `${origin}${badgePath}`;
              const htmlSnippet = `<a href="${pageUrl}" target="_blank" rel="noopener noreferrer"><img src="${badgeUrl}" alt="${treeState.title} on Grove" /></a>`;
              const mdSnippet = `[![${treeState.title} on Grove](${badgeUrl})](${pageUrl})`;

              return (
                <div className="grid gap-5 lg:grid-cols-[1fr_220px]">
                  <div className="space-y-4">
                    <div className="flex min-h-[84px] items-center justify-center rounded-[12px] border border-[#111]/15 bg-[#FFF6E5]/70 p-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={badgePath} alt="Live Grove button preview" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-[#111]/65">
                          HTML snippet
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(htmlSnippet);
                            setCopiedSnippet("html");
                            showToast("HTML snippet copied!", "success");
                            setTimeout(() => setCopiedSnippet(null), 2000);
                          }}
                          className="text-xs font-bold text-[#12372A] underline cursor-pointer"
                        >
                          {copiedSnippet === "html" ? "Copied!" : "Copy HTML"}
                        </button>
                      </div>
                      <pre className="scroll-neat overflow-x-auto rounded-[10px] border border-[#111]/15 bg-[#FAF6EE] p-3 text-[11px] font-mono text-[#111]">
                        {htmlSnippet}
                      </pre>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-[#111]/65">
                          Markdown snippet
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(mdSnippet);
                            setCopiedSnippet("md");
                            showToast("Markdown snippet copied!", "success");
                            setTimeout(() => setCopiedSnippet(null), 2000);
                          }}
                          className="text-xs font-bold text-[#12372A] underline cursor-pointer"
                        >
                          {copiedSnippet === "md" ? "Copied!" : "Copy Markdown"}
                        </button>
                      </div>
                      <pre className="scroll-neat overflow-x-auto rounded-[10px] border border-[#111]/15 bg-[#FAF6EE] p-3 text-[11px] font-mono text-[#111]">
                        {mdSnippet}
                      </pre>
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-between gap-3 rounded-[12px] border border-[#111]/15 bg-[#FFF6E5]/70 p-4 text-center">
                    <div className="text-xs font-bold uppercase text-[#111]/65">QR Code</div>
                    {qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrDataUrl}
                        alt={`QR code for ${sharePath}`}
                        className="h-36 w-36 rounded-[10px] border border-[#111]/15"
                      />
                    ) : (
                      <div className="h-36 w-36 rounded-[10px] bg-white" />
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
