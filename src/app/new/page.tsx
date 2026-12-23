"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { NewTreeSkeletonBody } from "@/components/ui/skeletons";
import { TREE_THEMES } from "@/lib/themes";
import { createClient } from "@/lib/supabase/client";
import type { TreeThemeId } from "@/lib/types";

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

  const [purpose, setPurpose] = useState<PurposeId>(validPurpose);
  const [title, setTitle] = useState("");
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

      const res = await fetch("/api/trees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug: targetSlug,
          purpose,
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

            {/* Title */}
            <div>
              <label htmlFor="tree-title" className="mb-1.5 block text-sm font-bold text-[#111]">
                Tree Title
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
                <span className="mb-1.5 block text-xs font-bold uppercase">Price per box</span>
                <div className="rounded-[12px] border-[2px] border-[#111]/25 bg-white px-3.5 py-2.5 text-sm font-bold tabular-nums">
                  ₦1,000 fixed per box
                </div>
              </div>
              <div>
                <label htmlFor="max-boxes" className="mb-1.5 block text-xs font-bold uppercase">
                  Max boxes per gift (1 – {serverMaxBoxes})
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
