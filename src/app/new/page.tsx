"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NewTreeSkeletonBody } from "@/components/ui/skeletons";
import { SessionIssueBanner } from "@/components/ui/error-state";
import { TREE_THEMES } from "@/lib/themes";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-fetch";
import { handleClientAuthFailure } from "@/lib/auth-session";
import { ItemIcon } from "@/components/ItemIcon";
import { SAFE_ITEM_ICONS, TREE_KINDS, pluralize } from "@/lib/tree-config";
import type { ItemIconId, TreeKind, TreeThemeId } from "@/lib/types";

const OCCASIONS = [
  { id: "thank", label: "Thank someone" },
  { id: "creator", label: "Support a creator" },
  { id: "group", label: "Group contribution" },
  { id: "wedding", label: "Wedding" },
  { id: "festive", label: "Celebration" },
  { id: "graduation", label: "Graduation" },
  { id: "other", label: "Other" },
] as const;

type PurposeId = (typeof OCCASIONS)[number]["id"];

const KIND_COPY: Record<
  TreeKind,
  {
    heading: string;
    submitLabel: string;
    submittingLabel: string;
    titlePlaceholder: string;
    defaultItem: string;
    defaultIcon: ItemIconId;
    defaultCustomAmount: boolean;
  }
> = {
  gift: {
    heading: "Plant a gift tree",
    submitLabel: "Launch my gift tree",
    submittingLabel: "Planting tree...",
    titlePlaceholder: "e.g. Thank You, Mrs. Adeyemi",
    defaultItem: "Gift box",
    defaultIcon: "gift",
    defaultCustomAmount: false,
  },
  support: {
    heading: "Create your support page",
    submitLabel: "Launch my page",
    submittingLabel: "Creating page...",
    titlePlaceholder: "e.g. Tunde's Creator Page",
    defaultItem: "Coffee",
    defaultIcon: "coffee",
    defaultCustomAmount: true,
  },
  fundraiser: {
    heading: "Start a fundraiser",
    submitLabel: "Launch fundraiser",
    submittingLabel: "Launching fundraiser...",
    titlePlaceholder: "e.g. Community Library Roof",
    defaultItem: "Contribution",
    defaultIcon: "hand-coins",
    defaultCustomAmount: true,
  },
};

const STYLE_KEYS: Array<"pop" | "calm" | "festive"> = ["pop", "calm", "festive"];

function NewTreeForm() {
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [authIssue, setAuthIssue] = useState<"transient" | "expired" | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [existingUsername, setExistingUsername] = useState<string | null>(null);

  // Fallback username prompt for legacy accounts without a username
  const [usernameInput, setUsernameInput] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");
  const [usernameReason, setUsernameReason] = useState<string | null>(null);

  const [kind, setKind] = useState<TreeKind>("gift");
  const [purpose, setPurpose] = useState<PurposeId>("thank");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [itemName, setItemName] = useState(KIND_COPY.gift.defaultItem);
  const [itemIcon, setItemIcon] = useState<ItemIconId>(KIND_COPY.gift.defaultIcon);
  const [unitPriceNaira, setUnitPriceNaira] = useState<number>(1000);
  const [minUnitPriceNaira, setMinUnitPriceNaira] = useState(500);
  const [maxUnitPriceNaira, setMaxUnitPriceNaira] = useState(100000);
  const [platformFeePercent, setPlatformFeePercent] = useState(4);
  const [allowCustomAmount, setAllowCustomAmount] = useState(false);
  const [goalNaira, setGoalNaira] = useState("");
  const [theme, setTheme] = useState<TreeThemeId>("pop");
  const [serverMaxBoxes, setServerMaxBoxes] = useState(200);
  const [maxBoxesPerGift, setMaxBoxesPerGift] = useState(200);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [isAmountsPublic, setIsAmountsPublic] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => {
        setAuthChecked(true);
        setIsSignedIn(false);
      });
      return;
    }

    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        setIsSignedIn(false);
        setAuthChecked(true);
        return;
      }
      setIsSignedIn(true);
      setUserEmail(data.user.email ?? null);

      try {
        const res = await apiFetch<{
          hasActiveTree?: boolean;
          username?: string;
          maxBoxesPerGift?: number;
          minUnitPriceNaira?: number;
          maxUnitPriceNaira?: number;
          platformFeePercent?: number;
        }>("/api/trees?mine=1", { cache: "no-store" });
        if (!res.ok) {
          if (res.error.status === 401) {
            const outcome = await handleClientAuthFailure({
              supabase,
              route: "/new",
              reason: "new_tree_401",
            });
            if (outcome !== "recovered") {
              setAuthIssue(outcome);
            }
          } else {
            setError(res.error.message);
          }
        } else {
          const info = res.data;
          if (info.hasActiveTree) {
            router.replace("/dashboard");
            return;
          }
          if (typeof info.username === "string" && info.username.length >= 3) {
            setExistingUsername(info.username);
          }
          if (typeof info.maxBoxesPerGift === "number" && info.maxBoxesPerGift >= 1) {
            setServerMaxBoxes(info.maxBoxesPerGift);
            setMaxBoxesPerGift(info.maxBoxesPerGift);
          }
          if (typeof info.minUnitPriceNaira === "number") {
            setMinUnitPriceNaira(info.minUnitPriceNaira);
          }
          if (typeof info.maxUnitPriceNaira === "number") {
            setMaxUnitPriceNaira(info.maxUnitPriceNaira);
          }
          if (typeof info.platformFeePercent === "number") {
            setPlatformFeePercent(info.platformFeePercent);
          }
        }
      } catch {
        setError("Something went wrong on our side. Try again.");
      }
      setAuthChecked(true);
    });
  }, [router]);

  useEffect(() => {
    if (existingUsername) return;
    const clean = usernameInput.trim().toLowerCase();
    if (clean.length < 3) {
      queueMicrotask(() => {
        setUsernameStatus("idle");
        setUsernameReason(null);
      });
      return;
    }
    queueMicrotask(() => setUsernameStatus("checking"));
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/username?check=${encodeURIComponent(clean)}`);
        const data = await res.json();
        setUsernameStatus(data.available ? "available" : "taken");
        setUsernameReason(data.reason ?? null);
      } catch {
        setUsernameStatus("idle");
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [existingUsername, usernameInput]);

  function handleSelectKind(nextKind: TreeKind) {
    setKind(nextKind);
    const defaults = KIND_COPY[nextKind];
    setItemName(defaults.defaultItem);
    setItemIcon(defaults.defaultIcon);
    setAllowCustomAmount(defaults.defaultCustomAmount);
    if (nextKind === "support") {
      setPurpose("creator");
    } else if (nextKind === "fundraiser") {
      setPurpose("group");
    }
  }

  const priceOutOfRange =
    !Number.isFinite(unitPriceNaira) ||
    unitPriceNaira < minUnitPriceNaira ||
    unitPriceNaira > maxUnitPriceNaira;

  const safeUnitNaira = Number.isFinite(unitPriceNaira) && unitPriceNaira > 0
    ? Math.floor(unitPriceNaira)
    : 0;
  const feeNaira = Math.round((safeUnitNaira * platformFeePercent) / 100);
  const giverPaysNaira = safeUnitNaira + feeNaira;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (priceOutOfRange) {
      setError(
        `Price must be between ₦${minUnitPriceNaira.toLocaleString()} and ₦${maxUnitPriceNaira.toLocaleString()}.`
      );
      return;
    }

    setSubmitting(true);

    try {
      let targetSlug = existingUsername;
      if (!targetSlug) {
        const cleanU = usernameInput.trim().toLowerCase();
        if (!/^[a-z0-9_-]{3,30}$/.test(cleanU)) {
          setError(
            "Choose a username (3–30 lowercase letters, numbers, hyphens, or underscores)."
          );
          setSubmitting(false);
          return;
        }
        const uRes = await apiFetch<{ username: string }>("/api/auth/username", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: cleanU }),
        });
        if (!uRes.ok) {
          if (uRes.error.status === 401) setAuthIssue("expired");
          setError(uRes.error.message || "Could not save username.");
          setSubmitting(false);
          return;
        }
        targetSlug = uRes.data.username;
      }

      if (
        (kind === "support" || kind === "fundraiser") &&
        description.trim().length < 40
      ) {
        setError(
          "Support and fundraiser pages require a description of at least 40 characters."
        );
        setSubmitting(false);
        return;
      }

      const parsedGoal = goalNaira.trim() ? Number(goalNaira) : null;

      const res = await apiFetch<{ slug: string }>("/api/trees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug: targetSlug,
          kind,
          purpose,
          description: description.trim() || null,
          itemName: itemName.trim() || KIND_COPY[kind].defaultItem,
          itemIcon,
          unitPriceNaira: safeUnitNaira,
          allowCustomAmount,
          isAmountsPublic,
          goalNaira: kind === "fundraiser" && parsedGoal ? parsedGoal : null,
          theme,
          mode: "boxes",
          maxBoxesPerGift: Number(maxBoxesPerGift) || serverMaxBoxes,
          showOnLeaderboard,
        }),
      });
      if (!res.ok) {
        if (res.error.status === 401) setAuthIssue("expired");
        setError(res.error.message || "Could not create page.");
        setSubmitting(false);
        return;
      }

      router.push(`/${res.data.slug}`);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  const activeCopy = KIND_COPY[kind];
  const displayItemName = itemName.trim() || activeCopy.defaultItem;
  const displayItemPlural = pluralize(2, displayItemName).toLowerCase();
  const liveUsername = existingUsername || usernameInput.trim().toLowerCase() || "yourname";

  return (
    <AppShell userEmail={userEmail}>
      <div className="mx-auto max-w-2xl">
        {authIssue && (
          <SessionIssueBanner
            mode={authIssue}
            onRetry={() => window.location.reload()}
            signInHref="/login?redirectTo=/new"
          />
        )}
        <div className="mb-6">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#12372A] sm:text-4xl">
            {activeCopy.heading}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#111]/75 tabular-nums">
            Each {displayItemName.toLowerCase()} is ₦{safeUnitNaira.toLocaleString()}.
          </p>
        </div>

        {authChecked && !isSignedIn ? (
          <div className="nb-card space-y-4 rounded-[16px] bg-white p-6 text-center">
            <h2 className="font-display text-2xl">Sign in to continue</h2>
            <p className="text-sm font-medium text-[#111]/75">
              Sign in with your email so you can manage your page and request payouts anytime.
            </p>
            <Link
              href="/login?redirectTo=/new"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center rounded-[12px] bg-[#FF6B35] px-7 text-base font-bold text-[#111]"
            >
              Continue to Sign in
            </Link>
          </div>
        ) : !authChecked ? (
          <NewTreeSkeletonBody />
        ) : (
          <form onSubmit={handleSubmit} className="nb-card space-y-6 rounded-[16px] bg-white p-6">
            {/* Kind Selector (Top-level choice) */}
            <div>
              <span className="mb-2 block text-sm font-bold text-[#111]">
                What kind of page is this?
              </span>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {TREE_KINDS.map((k) => {
                  const selected = kind === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => handleSelectKind(k.id)}
                      className={`rounded-[12px] border-[2px] border-[#111] p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? "bg-[#7BD389] text-[#111] shadow-[3px_3px_0_#111]"
                          : "bg-[#FFF6E5] text-[#111]/85 hover:bg-white"
                      }`}
                    >
                      <div className="font-display text-sm font-extrabold">{k.label}</div>
                      <div className="mt-0.5 text-xs font-medium opacity-80">
                        {k.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Grove Link */}
            {existingUsername ? (
              <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] px-4 py-3 text-sm font-bold">
                Your Grove link:{" "}
                <span className="text-[#12372A]">grove.ng/{liveUsername}</span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] px-4 py-3 text-sm font-bold">
                  Your Grove link:{" "}
                  <span className="text-[#12372A]">grove.ng/{liveUsername}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] px-3 py-3 text-xs font-bold sm:text-sm">
                    grove.ng/
                  </span>
                  <input
                    id="legacy-username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={usernameInput}
                    onChange={(e) =>
                      setUsernameInput(
                        e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "")
                      )
                    }
                    placeholder="yourname"
                    aria-label="Choose your username"
                    className="nb-input min-w-0 flex-1 rounded-[12px] px-3.5 py-3 text-sm font-bold"
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#111]/65">3–30 chars: a-z, 0-9, -, _</span>
                  {usernameStatus === "checking" && <span>Checking...</span>}
                  {usernameStatus === "available" && (
                    <span className="text-emerald-700">Available</span>
                  )}
                  {usernameStatus === "taken" && (
                    <span className="text-[#FF6B35]">
                      {usernameReason || "Unavailable"}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Page Title */}
            <div>
              <label htmlFor="tree-title" className="mb-1.5 block text-sm font-bold text-[#111]">
                Page title
              </label>
              <input
                id="tree-title"
                type="text"
                required
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={activeCopy.titlePlaceholder}
                className="nb-input w-full rounded-[12px] px-4 py-3 text-base font-bold"
              />
            </div>

            {/* Short Description */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="tree-description" className="text-sm font-bold text-[#111]">
                  {kind === "gift"
                    ? "Short description (optional)"
                    : "Short description (min 40 chars)"}
                </label>
                <span className="text-xs font-semibold text-[#111]/60">
                  {description.length}/500
                </span>
              </div>
              <textarea
                id="tree-description"
                rows={3}
                maxLength={500}
                required={kind === "support" || kind === "fundraiser"}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  kind === "gift"
                    ? "Share what this page is for..."
                    : "Explain clearly who this is for and how contributions will be used (at least 40 characters)..."
                }
                className="nb-input w-full rounded-[12px] px-4 py-3 text-sm font-medium"
              />
            </div>

            {/* Item Name & Price */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="item-name" className="mb-1.5 block text-sm font-bold text-[#111]">
                  Item name
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  maxLength={30}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="nb-input w-full rounded-[12px] px-3.5 py-2.5 text-sm font-bold"
                />
              </div>

              <div>
                <label htmlFor="unit-price" className="mb-1.5 block text-sm font-bold text-[#111]">
                  Price per {displayItemName.toLowerCase()}
                </label>
                <div className="flex items-center overflow-hidden rounded-[12px] border-[2px] border-[#111] bg-white">
                  <span className="border-r-[2px] border-[#111] bg-[#FFF6E5] px-3 py-2.5 text-sm font-extrabold text-[#12372A]">
                    ₦
                  </span>
                  <input
                    id="unit-price"
                    type="number"
                    min={minUnitPriceNaira}
                    max={maxUnitPriceNaira}
                    step={100}
                    value={unitPriceNaira}
                    onChange={(e) => setUnitPriceNaira(Number(e.target.value))}
                    className="w-full bg-white px-3 py-2.5 text-sm font-bold tabular-nums focus:outline-none"
                  />
                </div>
                {priceOutOfRange ? (
                  <p className="mt-1.5 text-xs font-bold text-[#D9381E]">
                    Price must be between ₦{minUnitPriceNaira.toLocaleString()} and ₦
                    {maxUnitPriceNaira.toLocaleString()}.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs font-semibold text-[#111]/75 tabular-nums">
                    Givers pay ₦{giverPaysNaira.toLocaleString()} (includes {platformFeePercent}%
                    fee) and you receive ₦{safeUnitNaira.toLocaleString()} per unit.
                  </p>
                )}
              </div>
            </div>

            {/* Optional Goal (Fundraiser) */}
            {kind === "fundraiser" && (
              <div>
                <label htmlFor="goal-naira" className="mb-1.5 block text-sm font-bold text-[#111]">
                  Goal (₦, optional)
                </label>
                <input
                  id="goal-naira"
                  type="number"
                  min={1000}
                  max={50000000}
                  value={goalNaira}
                  onChange={(e) => setGoalNaira(e.target.value)}
                  placeholder="e.g. 500000"
                  className="nb-input w-full rounded-[12px] px-3.5 py-2.5 text-sm font-bold tabular-nums"
                />
              </div>
            )}

            {/* Collapsed "More options" */}
            <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5]">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((o) => !o)}
                className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left text-sm font-bold text-[#111] cursor-pointer"
              >
                <span>More options</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${moreOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {moreOpen && (
                <div className="space-y-5 border-t-[2px] border-[#111] p-4">
                  {/* Item Icon */}
                  <div>
                    <span className="mb-2 block text-xs font-bold uppercase text-[#111]/75">
                      Item icon
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {SAFE_ITEM_ICONS.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          title={ic.label}
                          aria-label={ic.label}
                          onClick={() => setItemIcon(ic.id)}
                          className={`flex h-11 w-11 items-center justify-center rounded-[10px] border-[2px] border-[#111] transition-colors cursor-pointer ${
                            itemIcon === ic.id
                              ? "bg-[#FF6B35] text-[#111]"
                              : "bg-white text-[#111]/75 hover:bg-[#FAF6EE]"
                          }`}
                        >
                          <ItemIcon icon={ic.id} className="h-4 w-4" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tree Style */}
                  <div>
                    <span className="mb-2 block text-xs font-bold uppercase text-[#111]/75">
                      Tree style
                    </span>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {STYLE_KEYS.map((id) => {
                        const t = TREE_THEMES[id];
                        const selected = theme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setTheme(t.id)}
                            className={`rounded-[12px] border-[2px] border-[#111] p-3 text-left transition-all cursor-pointer ${
                              selected
                                ? "shadow-[3px_3px_0_#111] -translate-x-0.5 -translate-y-0.5"
                                : "opacity-85 hover:opacity-100"
                            }`}
                            style={{ backgroundColor: t.bgCream, color: t.textColor }}
                          >
                            <div className="mb-2 flex items-center gap-1.5">
                              <span
                                className="h-5 w-5 rounded-full border-[2px] border-[#111]"
                                style={{ backgroundColor: t.canopyPrimary }}
                              />
                              <span
                                className="h-5 w-5 rounded-full border-[2px] border-[#111]"
                                style={{ backgroundColor: t.accent }}
                              />
                            </div>
                            <div className="font-display text-sm font-extrabold">{t.name}</div>
                            <div className="text-xs font-medium opacity-80">{t.tagline}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Occasion (Advanced) */}
                  <div>
                    <label
                      htmlFor="occasion-select"
                      className="mb-1.5 block text-xs font-bold uppercase text-[#111]/75"
                    >
                      Occasion (optional)
                    </label>
                    <select
                      id="occasion-select"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value as PurposeId)}
                      className="nb-input w-full rounded-[12px] bg-white px-3.5 py-2.5 text-sm font-bold"
                    >
                      {OCCASIONS.map((occ) => (
                        <option key={occ.id} value={occ.id}>
                          {occ.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Most items one person can send at once */}
                  <div>
                    <label
                      htmlFor="max-boxes"
                      className="mb-1.5 block text-xs font-bold uppercase text-[#111]/75"
                    >
                      Most {displayItemPlural} one person can send at once (1 – {serverMaxBoxes})
                    </label>
                    <input
                      id="max-boxes"
                      type="number"
                      min={1}
                      max={serverMaxBoxes}
                      value={maxBoxesPerGift}
                      onChange={(e) => setMaxBoxesPerGift(Number(e.target.value))}
                      className="nb-input w-full rounded-[12px] bg-white px-3.5 py-2.5 text-sm font-bold tabular-nums"
                    />
                  </div>

                  {/* Toggles */}
                  <div className="space-y-2.5">
                    <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] border-[2px] border-[#111] bg-white p-3">
                      <input
                        type="checkbox"
                        checked={allowCustomAmount}
                        onChange={(e) => setAllowCustomAmount(e.target.checked)}
                        className="h-4 w-4 accent-[#12372A]"
                      />
                      <span className="text-xs font-bold">
                        Allow contributors to enter a custom amount
                      </span>
                    </label>

                    <label className="flex w-full cursor-pointer items-start gap-2.5 rounded-[12px] border-[2px] border-[#111] bg-white p-3">
                      <input
                        type="checkbox"
                        checked={showOnLeaderboard}
                        onChange={(e) => setShowOnLeaderboard(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#12372A]"
                      />
                      <span>
                        <span className="block text-xs font-bold">
                          Show my tree on the public Top Trees board
                        </span>
                        <span className="block text-[11px] font-medium text-[#111]/70">
                          Only your page title, link, and count appear—never naira amounts.
                        </span>
                      </span>
                    </label>

                    <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] border-[2px] border-[#111] bg-white p-3">
                      <input
                        type="checkbox"
                        checked={isAmountsPublic}
                        onChange={(e) => setIsAmountsPublic(e.target.checked)}
                        className="h-4 w-4 accent-[#FF6B35]"
                      />
                      <span className="text-xs font-bold">
                        Show unit price publicly on the page (off by default)
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[12px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || priceOutOfRange || (!existingUsername && usernameStatus === "taken")}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center rounded-[12px] bg-[#FF6B35] px-6 py-4 text-lg font-extrabold text-[#111]"
            >
              {submitting ? activeCopy.submittingLabel : activeCopy.submitLabel}
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}

export default function NewTreePage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <NewTreeSkeletonBody />
        </AppShell>
      }
    >
      <NewTreeForm />
    </Suspense>
  );
}
