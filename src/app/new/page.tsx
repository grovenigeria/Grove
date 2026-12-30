"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { NewTreeSkeletonBody } from "@/components/ui/skeletons";
import { TREE_THEMES } from "@/lib/themes";
import { createClient } from "@/lib/supabase/client";
import { ItemIcon } from "@/components/ItemIcon";
import { SAFE_ITEM_ICONS, TREE_KINDS } from "@/lib/tree-config";
import type { ItemIconId, TreeKind, TreeThemeId } from "@/lib/types";

const PURPOSES = [
  { id: "thank", label: "Thank someone", placeholder: "e.g. Thank You, Mrs. Adeyemi" },
  { id: "creator", label: "Support a creator", placeholder: "e.g. Tunde's Creator Grove" },
  { id: "group", label: "Group gift", placeholder: "e.g. Block C Appreciation Gift" },
  { id: "wedding", label: "Wedding", placeholder: "e.g. Ada & Chidi's Wedding Tree" },
  { id: "festive", label: "Celebration", placeholder: "e.g. Adeyemi Family Celebration" },
  { id: "graduation", label: "Graduation", placeholder: "e.g. Kemi's Graduation Tree" },
  { id: "other", label: "Other", placeholder: "e.g. Farewell to Abuja" },
] as const;

type PurposeId = (typeof PURPOSES)[number]["id"];

const STYLE_KEYS: Array<"pop" | "calm" | "festive"> = ["pop", "calm", "festive"];

function NewTreeForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPurposeParam = searchParams.get("purpose") as PurposeId | null;
  const validPurpose = PURPOSES.some((p) => p.id === initialPurposeParam)
    ? (initialPurposeParam as PurposeId)
    : "thank";

  const [authChecked, setAuthChecked] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [existingUsername, setExistingUsername] = useState<string | null>(null);

  // Fallback username prompt for legacy accounts without a username
  const [usernameInput, setUsernameInput] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");
  const [usernameReason, setUsernameReason] = useState<string | null>(null);

  const [kind, setKind] = useState<TreeKind>("gift");
  const [purpose, setPurpose] = useState<PurposeId>(validPurpose);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [itemName, setItemName] = useState("Gift box");
  const [itemIcon, setItemIcon] = useState<ItemIconId>("gift");
  const [unitPriceNaira, setUnitPriceNaira] = useState(1000);
  const [minUnitPriceNaira, setMinUnitPriceNaira] = useState(500);
  const [maxUnitPriceNaira, setMaxUnitPriceNaira] = useState(100000);
  const [allowCustomAmount, setAllowCustomAmount] = useState(false);
  const [goalNaira, setGoalNaira] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [theme, setTheme] = useState<TreeThemeId>("pop");
  const [serverMaxBoxes, setServerMaxBoxes] = useState(200);
  const [maxBoxesPerGift, setMaxBoxesPerGift] = useState(200);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [isAmountsPublic, setIsAmountsPublic] = useState(false);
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
        const res = await fetch("/api/trees?mine=1", { cache: "no-store" });
        if (res.ok) {
          const info = await res.json();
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
        }
      } catch {
        // Ignore network error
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
        const uRes = await fetch("/api/auth/username", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: cleanU }),
        });
        const uData = await uRes.json();
        if (!uRes.ok) {
          setError(uData.error || "Could not save username.");
          setSubmitting(false);
          return;
        }
        targetSlug = uData.username;
      }

      if ((kind === "support" || kind === "fundraiser") && description.trim().length < 40) {
        setError("Support and fundraiser pages require a story/description of at least 40 characters.");
        setSubmitting(false);
        return;
      }

      const parsedGoal = goalNaira.trim() ? Number(goalNaira) : null;
      const parsedDeadline = deadlineDate
        ? new Date(`${deadlineDate}T23:59:59.000Z`).toISOString()
        : null;

      const res = await fetch("/api/trees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug: targetSlug,
          kind,
          purpose,
          description: description.trim() || null,
          itemName: itemName.trim() || "Gift box",
          itemIcon,
          unitPriceNaira: Number(unitPriceNaira) || 1000,
          allowCustomAmount,
          goalNaira: kind === "fundraiser" && parsedGoal ? parsedGoal : null,
          deadlineAt: kind === "fundraiser" ? parsedDeadline : null,
          theme,
          mode: "boxes",
          maxBoxesPerGift: Number(maxBoxesPerGift) || serverMaxBoxes,
          showOnLeaderboard,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create tree.");
        setSubmitting(false);
        return;
      }

      router.push(`/${data.slug}`);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  const activePurpose = PURPOSES.find((p) => p.id === purpose) ?? PURPOSES[0];

  return (
    <AppShell userEmail={userEmail}>
      <div className="mx-auto max-w-2xl">
        <div className="mb-6">
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Plant a Gift Tree
          </h1>
          <p className="mt-1 text-sm font-medium text-[#111]/75">
            Set your title and tree style. Every gift box is ₦1,000.
          </p>
        </div>

        {authChecked && !isSignedIn ? (
          <div className="nb-card space-y-4 rounded-[16px] bg-white p-6 text-center">
            <h2 className="font-display text-2xl">Sign in to plant your tree</h2>
            <p className="text-sm font-medium text-[#111]/75">
              Sign in with your email so you can manage wishes and request payouts anytime.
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
            {/* Purpose Selector */}
            <div>
              <span className="mb-2 block text-sm font-bold text-[#111]">
                What is this tree for?
              </span>
              <div className="flex flex-wrap gap-2">
                {PURPOSES.map((item) => {
                  const selected = purpose === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPurpose(item.id)}
                      className={`rounded-[12px] border-[2px] border-[#111] px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                        selected
                          ? "bg-[#FF6B35] text-[#111] shadow-[3px_3px_0_#111]"
                          : "bg-[#FFF8E7] text-[#111] hover:bg-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Username link (read-only if set at signup, or one-time prompt for older accounts) */}
            {existingUsername ? (
              <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] px-4 py-3 text-sm font-bold">
                Your Grove link:{" "}
                <span className="text-[#12372A]">grove.ng/{existingUsername}</span>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="legacy-username"
                  className="mb-1.5 block text-sm font-bold text-[#111]"
                >
                  Choose your username
                </label>
                <p className="mb-2 text-xs font-medium text-[#111]/70">
                  Set this once — it becomes your Grove link.
                </p>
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
                    className="nb-input min-w-0 flex-1 rounded-[12px] px-3.5 py-3 text-sm font-bold"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs font-bold">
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

            {/* Purpose / Kind */}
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
                      onClick={() => setKind(k.id)}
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

            {/* Title */}
            <div>
              <label htmlFor="tree-title" className="mb-1.5 block text-sm font-bold text-[#111]">
                Page Title
              </label>
              <input
                id="tree-title"
                type="text"
                required
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={activePurpose.placeholder}
                className="nb-input w-full rounded-[12px] px-4 py-3 text-base font-bold"
              />
            </div>

            {/* Story / Description */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="tree-description" className="text-sm font-bold text-[#111]">
                  {kind === "gift"
                    ? "Short description (optional)"
                    : "Story / purpose description (min 40 chars)"}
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
                    ? "Share what this tree is celebrating..."
                    : "Explain clearly who this is for and how contributions will be used (at least 40 characters)..."
                }
                className="nb-input w-full rounded-[12px] px-4 py-3 text-sm font-medium"
              />
            </div>

            {/* Item Name + Icon */}
            <div className="grid gap-4 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="item-name" className="mb-1.5 block text-xs font-bold uppercase">
                  Item name (e.g. Gift box, Coffee, Jollof)
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  maxLength={30}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-bold"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase">Item icon</span>
                <div className="flex flex-wrap gap-1.5">
                  {SAFE_ITEM_ICONS.map((ic) => (
                    <button
                      key={ic.id}
                      type="button"
                      title={ic.label}
                      aria-label={ic.label}
                      onClick={() => setItemIcon(ic.id)}
                      className={`flex h-10 w-10 items-center justify-center rounded-[10px] border-[2px] border-[#111] transition-colors cursor-pointer ${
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
            </div>

            {kind === "fundraiser" && (
              <div className="grid gap-4 rounded-[16px] border-[2px] border-[#111] bg-[#ECF8EF] p-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="goal-naira" className="mb-1.5 block text-xs font-bold uppercase">
                    Goal amount (₦, optional)
                  </label>
                  <input
                    id="goal-naira"
                    type="number"
                    min={1000}
                    max={50000000}
                    value={goalNaira}
                    onChange={(e) => setGoalNaira(e.target.value)}
                    placeholder="e.g. 500000"
                    className="nb-input w-full px-3.5 py-2.5 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="deadline-date" className="mb-1.5 block text-xs font-bold uppercase">
                    Deadline (optional)
                  </label>
                  <input
                    id="deadline-date"
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="nb-input w-full px-3.5 py-2.5 text-sm font-bold"
                  />
                </div>
              </div>
            )}

            {/* Tree Style (3 unique styles: Pop, Calm, Festive) */}
            <div>
              <span className="mb-2 block text-sm font-bold text-[#111]">Tree Style</span>
              <div className="grid gap-3 sm:grid-cols-3">
                {STYLE_KEYS.map((id) => {
                  const t = TREE_THEMES[id];
                  const selected = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`rounded-[12px] border-[2px] border-[#111] p-3 text-left transition-all ${
                        selected
                          ? "shadow-[4px_4px_0_#111] -translate-x-0.5 -translate-y-0.5"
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

            {/* Privacy & Leaderboard toggles */}
            <label className="flex w-full cursor-pointer items-start gap-2.5 rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] p-3">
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
                  Only your tree title, link, and box count appear—never naira amounts.
                </span>
              </span>
            </label>

            <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] p-3">
              <input
                type="checkbox"
                checked={isAmountsPublic}
                onChange={(e) => setIsAmountsPublic(e.target.checked)}
                className="h-4 w-4 accent-[#FF6B35]"
              />
              <span className="text-xs font-bold">
                Show box price publicly on the tree (off by default)
              </span>
            </label>

            <div className="grid gap-4 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="unit-price" className="mb-1.5 block text-xs font-bold uppercase">
                  Price per unit (₦{minUnitPriceNaira.toLocaleString()} – ₦
                  {maxUnitPriceNaira.toLocaleString()})
                </label>
                <input
                  id="unit-price"
                  type="number"
                  min={minUnitPriceNaira}
                  max={maxUnitPriceNaira}
                  step={100}
                  value={unitPriceNaira}
                  onChange={(e) => setUnitPriceNaira(Number(e.target.value))}
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="max-boxes" className="mb-1.5 block text-xs font-bold uppercase">
                  Max units per contribution (1 – {serverMaxBoxes})
                </label>
                <input
                  id="max-boxes"
                  type="number"
                  min={1}
                  max={serverMaxBoxes}
                  value={maxBoxesPerGift}
                  onChange={(e) => setMaxBoxesPerGift(Number(e.target.value))}
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-bold tabular-nums"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={allowCustomAmount}
                  onChange={(e) => setAllowCustomAmount(e.target.checked)}
                  className="h-4 w-4 accent-[#12372A]"
                />
                <span className="text-xs font-bold">
                  Allow contributors to enter a custom Naira amount
                </span>
              </label>
            </div>

            {error && (
              <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (!existingUsername && usernameStatus === "taken")}
              className="nb-btn flex min-h-[52px] w-full items-center justify-center rounded-[12px] bg-[#FF6B35] px-6 py-4 text-lg font-extrabold text-[#111]"
            >
              {submitting ? "Planting Tree..." : "Launch My Gift Tree"}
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
