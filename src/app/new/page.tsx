"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { OrnamentSvg } from "@/components/OrnamentSvg";
import { DEFAULT_TIERS, TREE_THEMES } from "@/lib/themes";
import { createClient } from "@/lib/supabase/client";
import type { OrnamentType, TreeThemeId } from "@/lib/types";

interface EditableTier {
  label: string;
  amount_naira: number;
  ornament_type: OrnamentType;
}

const PURPOSES = [
  { id: "thank", label: "Thank someone", placeholder: "e.g. Thank You, Mrs. Adeyemi" },
  { id: "creator", label: "Support a creator", placeholder: "e.g. Tunde's Creator Grove" },
  { id: "group", label: "Group gift", placeholder: "e.g. Block C Appreciation Gift" },
  { id: "wedding", label: "Wedding", placeholder: "e.g. Ada & Chidi's Wedding Tree" },
  { id: "festive", label: "Christmas / Eid", placeholder: "e.g. Adeyemi Family Christmas" },
  { id: "graduation", label: "Graduation", placeholder: "e.g. Kemi's Graduation Tree" },
  { id: "other", label: "Other", placeholder: "e.g. Farewell to Abuja" },
] as const;

type PurposeId = (typeof PURPOSES)[number]["id"];

function NewTreeForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPurposeParam = searchParams.get("purpose") as PurposeId | null;
  const initialSlugParam = searchParams.get("slug")?.toLowerCase().replace(/[^a-z0-9-]/g, "") ?? "";
  const validPurpose = PURPOSES.some((p) => p.id === initialPurposeParam)
    ? (initialPurposeParam as PurposeId)
    : "thank";

  const [authChecked, setAuthChecked] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);

  const [purpose, setPurpose] = useState<PurposeId>(validPurpose);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState(initialSlugParam);
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [theme, setTheme] = useState<TreeThemeId>("pop");
  const [mode, setMode] = useState<"boxes" | "tiers">("boxes");
  const [boxPriceNaira, setBoxPriceNaira] = useState(1000);
  const [maxBoxesPerGift, setMaxBoxesPerGift] = useState(50);
  const [goalNaira, setGoalNaira] = useState("");
  const [isAmountsPublic, setIsAmountsPublic] = useState(false);
  const [tiers, setTiers] = useState<EditableTier[]>(DEFAULT_TIERS);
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
    supabase.auth.getUser().then(({ data }) => {
      setIsSignedIn(Boolean(data.user));
      setAuthChecked(true);
    });
  }, []);

  // Live slug availability check
  useEffect(() => {
    const clean = slug.trim().toLowerCase();
    if (clean.length < 3) {
      queueMicrotask(() => setSlugStatus("idle"));
      return;
    }
    queueMicrotask(() => setSlugStatus("checking"));
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/trees?checkSlug=${encodeURIComponent(clean)}`);
        const data = await res.json();
        setSlugStatus(data.available ? "available" : "taken");
      } catch {
        setSlugStatus("idle");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [slug]);

  function handleSlugChange(val: string) {
    const formatted = val
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-");
    setSlug(formatted);
  }

  function updateTier(idx: number, patch: Partial<EditableTier>) {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  }

  function addTier() {
    if (tiers.length >= 6) return;
    setTiers((prev) => [
      ...prev,
      { label: "Bonus", amount_naira: 10000, ornament_type: "heart" },
    ]);
  }

  function removeTier(idx: number) {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const themeMap: Record<string, "pop" | "calm" | "festive"> = {
        pop: "pop",
        calm: "calm",
        festive: "festive",
        "grove-classic": "pop",
        "soft-sage": "calm",
        "night-festive": "festive",
      };
      const res = await fetch("/api/trees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug: slug.replace(/^-+|-+$/g, ""),
          purpose,
          theme: themeMap[theme] ?? "pop",
          mode,
          boxPriceNaira: Number(boxPriceNaira) || 1000,
          maxBoxesPerGift: Number(maxBoxesPerGift) || 50,
          goalNaira: goalNaira ? Number(goalNaira) : null,
          tiers: tiers.map((t) => ({
            label: t.label,
            amountNaira: Number(t.amount_naira),
            ornamentType: t.ornament_type,
          })),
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
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Plant a Gift Tree
        </h1>
        <p className="mt-1 text-base font-medium text-[#111]/75">
          Set up your tree in a minute and share the link anywhere.
        </p>
      </div>

      {authChecked && !isSignedIn ? (
        <div className="nb-card rounded-[12px] bg-white p-6 text-center space-y-4">
          <h2 className="font-display text-2xl font-extrabold">
            Sign in first to own your tree
          </h2>
          <p className="text-sm font-medium text-[#111]/80">
            Your friends don&apos;t need an account to send gifts, but you need one to
            manage your tree and request payouts.
          </p>
          <Link
            href="/login"
            className="nb-btn inline-flex min-h-[52px] items-center justify-center rounded-[12px] bg-[#FF6B35] px-6 font-bold text-base font-extrabold text-[#111]"
          >
            Sign in with Email
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="nb-card rounded-[12px] bg-white p-5 sm:p-8 space-y-6">
          {/* Purpose Selector */}
          <div>
            <span className="mb-2 block text-sm font-bold text-[#111]">
              What&apos;s this tree for?
            </span>
            <div className="flex flex-wrap gap-2">
              {PURPOSES.map((item) => {
                const selected = purpose === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPurpose(item.id)}
                    className={`rounded-[12px] border-[2px] border-[#111] px-3.5 py-2 text-sm font-bold transition-colors ${
                      selected
                        ? "bg-[#FF6B35] text-[#111] shadow-[2px_2px_0_#111]"
                        : "bg-[#FFF8E7] text-[#111] hover:bg-white"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div>
            <label htmlFor="tree-title" className="mb-1.5 block text-sm font-bold text-[#111]">
              Tree Title
            </label>
            <input
              id="tree-title"
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={activePurpose.placeholder}
              className="nb-input w-full rounded-[12px] px-4 py-3 text-base font-bold"
            />
          </div>

          {/* Slug */}
          <div>
            <label htmlFor="tree-slug" className="mb-1.5 block text-sm font-bold text-[#111]">
              Custom Share Link
            </label>
            <div className="flex items-center gap-2">
              <span className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] px-3 py-3 text-xs font-bold sm:text-sm">
                grove.gifts/
              </span>
              <input
                id="tree-slug"
                type="text"
                required
                minLength={3}
                maxLength={40}
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="thank-you-mrs-adeyemi"
                className="nb-input min-w-0 flex-1 rounded-[12px] px-3.5 py-3 text-sm font-bold"
              />
            </div>
            <div className="mt-1.5 text-xs font-bold">
              {slugStatus === "checking" && <span>Checking availability...</span>}
              {slugStatus === "available" && (
                <span className="text-emerald-700">Available</span>
              )}
              {slugStatus === "taken" && (
                <span className="text-[#FF6B35]">Not available or invalid format</span>
              )}
            </div>
          </div>

          {/* Theme Picker */}
          <div>
            <span className="mb-2 block text-sm font-bold text-[#111]">
              Tree Style
            </span>
            <div className="grid gap-3 sm:grid-cols-3">
              {Object.values(TREE_THEMES).map((t) => {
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

          {/* Optional Goal & Privacy */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tree-goal" className="mb-1.5 block text-sm font-bold text-[#111]">
                Goal Amount in ₦ (Optional)
              </label>
              <input
                id="tree-goal"
                type="number"
                min={500}
                step={100}
                value={goalNaira}
                onChange={(e) => setGoalNaira(e.target.value)}
                placeholder="e.g. 50000"
                className="nb-input w-full rounded-[12px] px-3.5 py-2.5 font-body tabular-nums text-sm font-bold"
              />
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] p-3">
                <input
                  type="checkbox"
                  checked={isAmountsPublic}
                  onChange={(e) => setIsAmountsPublic(e.target.checked)}
                  className="h-4 w-4 accent-[#FF6B35]"
                />
                <span className="text-xs font-bold">
                  Show gift amounts publicly on ornaments
                </span>
              </label>
            </div>
          </div>

          {/* Gift Mode Selector */}
          <div>
            <span className="mb-2 block text-sm font-bold text-[#111]">
              How friends drop gifts
            </span>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode("boxes")}
                className={`rounded-[16px] border-[2px] border-[#111] p-3.5 text-left transition-all ${
                  mode === "boxes" ? "bg-[#7BD389] shadow-[4px_4px_0_#111]" : "bg-[#FFF6E5]"
                }`}
              >
                <div className="font-display text-base">Gift Boxes (Recommended)</div>
                <div className="mt-0.5 text-xs font-medium text-[#111]/80">
                  Set one box price. Friends send 1 to 50 boxes as one stacked gift.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMode("tiers")}
                className={`rounded-[16px] border-[2px] border-[#111] p-3.5 text-left transition-all ${
                  mode === "tiers" ? "bg-[#7BD389] shadow-[4px_4px_0_#111]" : "bg-[#FFF6E5]"
                }`}
              >
                <div className="font-display text-base">Ornament Tiers</div>
                <div className="mt-0.5 text-xs font-medium text-[#111]/80">
                  Pick fixed amounts for Leaf, Lantern, Fruit, and Heart ornaments.
                </div>
              </button>
            </div>
          </div>

          {mode === "boxes" ? (
            <div className="grid gap-4 rounded-[16px] border-[2px] border-[#111] bg-[#FFF6E5] p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="box-price" className="mb-1.5 block text-xs font-bold uppercase">
                  Price per box (₦500 – ₦50,000)
                </label>
                <input
                  id="box-price"
                  type="number"
                  min={500}
                  max={50000}
                  step={100}
                  value={boxPriceNaira}
                  onChange={(e) => setBoxPriceNaira(Number(e.target.value))}
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="max-boxes" className="mb-1.5 block text-xs font-bold uppercase">
                  Max boxes per gift (1 – 50)
                </label>
                <input
                  id="max-boxes"
                  type="number"
                  min={1}
                  max={50}
                  value={maxBoxesPerGift}
                  onChange={(e) => setMaxBoxesPerGift(Number(e.target.value))}
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-bold tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-bold text-[#111]">Gift Amounts (₦)</span>
                <button
                  type="button"
                  onClick={addTier}
                  className="rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] px-3 py-1.5 text-xs font-bold shadow-[2px_2px_0_#111] hover:bg-[#FF6B35]"
                >
                  + Add Tier
                </button>
              </div>

              <div className="space-y-2.5">
              {tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-2 rounded-[12px] border-[2px] border-[#111] bg-[#FFF8E7] p-2.5"
                >
                  <OrnamentSvg type={tier.ornament_type} size={32} />
                  <input
                    type="text"
                    required
                    value={tier.label}
                    onChange={(e) => updateTier(idx, { label: e.target.value })}
                    placeholder="Label"
                    className="nb-input min-w-[90px] flex-1 rounded-[12px] px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    type="number"
                    required
                    min={100}
                    step={100}
                    value={tier.amount_naira}
                    onChange={(e) =>
                      updateTier(idx, { amount_naira: Number(e.target.value) })
                    }
                    className="nb-input w-24 rounded-[12px] px-2.5 py-1.5 font-body tabular-nums text-xs font-bold"
                  />
                  <select
                    value={tier.ornament_type}
                    onChange={(e) =>
                      updateTier(idx, {
                        ornament_type: e.target.value as OrnamentType,
                      })
                    }
                    className="nb-input rounded-[12px] px-2 py-1.5 text-xs font-bold"
                  >
                    <option value="leaf">Leaf</option>
                    <option value="lantern">Lantern</option>
                    <option value="fruit">Fruit</option>
                    <option value="heart">Heart</option>
                  </select>
                  {tiers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTier(idx)}
                      aria-label="Remove tier"
                      className="rounded-[12px] border-[2px] border-[#111] bg-white px-2.5 py-1.5 text-xs font-bold hover:bg-[#FF6B35]"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          )}

          {error && (
            <div className="rounded-[12px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || slugStatus === "taken"}
            className="nb-btn flex min-h-[52px] w-full items-center justify-center rounded-[12px] bg-[#FF6B35] px-6 py-4 font-bold text-lg font-extrabold text-[#111]"
          >
            {submitting ? "Planting Tree..." : "Launch My Gift Tree"}
          </button>
        </form>
      )}
    </main>
  );
}

export default function NewTreePage() {
  return (
    <div className="min-h-screen bg-[#FFF8E7] text-[#111]">
      <Navbar />
      <Suspense fallback={<div className="p-8 text-center font-bold">Loading...</div>}>
        <NewTreeForm />
      </Suspense>
    </div>
  );
}
