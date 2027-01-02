import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/AppShell";
import { DashboardClient } from "@/components/DashboardClient";
import { DashboardSkeletonBody } from "@/components/ui/skeletons";
import { SessionIssueBanner } from "@/components/ui/error-state";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedAdmin } from "@/lib/admin-auth";
import {
  extractAuthErrorCode,
  hasSupabaseSessionCookie,
  logAuthRedirectDecision,
} from "@/lib/auth-session";
import { computeOwnerAvailableBalanceKobo, getGiftOwnerReceivesKobo } from "@/lib/owner-balance";

function computeWeekRaisedKobo(
  gifts: Array<{
    created_at: string;
    amount_kobo: number;
    charge_kobo?: number | null;
    fee_kobo?: number | null;
    cover_fee?: boolean | null;
  }>
): number {
  const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return gifts.reduce((sum, g) => {
    const ts = new Date(g.created_at).getTime();
    return Number.isFinite(ts) && ts >= weekCutoff
      ? sum + getGiftOwnerReceivesKobo(g)
      : sum;
  }, 0);
}

async function DashboardContent() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const admin = createAdminClient();

  if (!supabase || !admin) {
    return (
      <AppShell>
        <div className="rounded-[20px] border-[2px] border-[#111] bg-white p-6 shadow-[4px_4px_0_#111]">
          <h1 className="font-display text-2xl">Supabase Not Configured</h1>
          <p className="mt-2 text-sm font-medium">
            Add your Supabase credentials to <code>.env.local</code>, or explore the{" "}
            <Link href="/demo" className="font-bold underline">
              live demo tree
            </Link>
            .
          </p>
        </div>
      </AppShell>
    );
  }

  const cookieStore = await cookies();
  const hasCookie = hasSupabaseSessionCookie(cookieStore.getAll());

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (!user || !user.email_confirmed_at) {
    if (hasCookie && (authError || !user)) {
      logAuthRedirectDecision({
        reason: "dashboard_cookie_present_auth_error",
        route: "/dashboard",
        errorCode: authError ? extractAuthErrorCode(authError) : "no_user_with_cookie",
      });
      return (
        <AppShell>
          <div className="mx-auto max-w-2xl py-6">
            <SessionIssueBanner
              mode={authError ? "transient" : "expired"}
              signInHref="/login?redirectTo=/dashboard"
            />
          </div>
        </AppShell>
      );
    }
    logAuthRedirectDecision({
      reason: user ? "dashboard_unconfirmed_email" : "dashboard_no_session_cookie",
      route: "/dashboard",
      errorCode: authError ? extractAuthErrorCode(authError) : "no_cookie",
    });
    redirect("/login");
  }

  const verifiedAdmin = await getVerifiedAdmin();

  const { data: trees } = await admin
    .from("trees")
    .select(
      "id, slug, title, theme, kind, item_name, item_icon, goal_amount_kobo, cover_image_url, card_template, card_accent, card_caption, created_at"
    )
    .eq("owner_id", user.id)
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1);

  const activeTree = trees?.[0] ?? null;

  if (!activeTree) {
    return (
      <AppShell userEmail={user.email} isAdmin={Boolean(verifiedAdmin)}>
        <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-8 text-center shadow-[4px_4px_0_#111] space-y-4">
          <h1 className="font-display text-3xl text-[#12372A]">Plant your Grove tree</h1>
          <p className="text-sm font-medium text-[#111]/75">
            Create your shareable gift tree in 60 seconds.
          </p>
          <Link
            href="/new"
            className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-6 text-base font-bold text-[#111]"
          >
            Create Your Tree
          </Link>
        </div>
      </AppShell>
    );
  }

  const [giftsRes, payoutsRes, ledgerRes] = await Promise.all([
    admin
      .from("gifts")
      .select(
        "id, giver_name, is_anonymous, quantity, amount_kobo, charge_kobo, fee_kobo, cover_fee, message, created_at"
      )
      .eq("tree_id", activeTree.id)
      .eq("status", "confirmed")
      .order("created_at", { ascending: false }),
    admin
      .from("payouts")
      .select("amount_kobo, status")
      .eq("tree_id", activeTree.id),
    admin
      .from("ledger_entries")
      .select("entry_type, amount_kobo")
      .eq("tree_id", activeTree.id),
  ]);

  const gifts = giftsRes.data ?? [];
  const totalBoxes = gifts.reduce((sum, g) => sum + Number(g.quantity || 1), 0);
  const totalRaisedKobo = gifts.reduce((sum, g) => sum + getGiftOwnerReceivesKobo(g), 0);
  const weekRaisedKobo = computeWeekRaisedKobo(gifts);

  const ledgerRows = ledgerRes.data ?? [];
  const availableBalanceKobo =
    ledgerRows.length > 0
      ? Math.max(
          0,
          ledgerRows.reduce((sum, row) => {
            if (row.entry_type === "owner_balance_credit") return sum + Number(row.amount_kobo);
            if (row.entry_type === "payout_debit" || row.entry_type === "refund") {
              return sum - Number(row.amount_kobo);
            }
            return sum;
          }, 0)
        )
      : computeOwnerAvailableBalanceKobo(gifts, payoutsRes.data ?? []);

  return (
    <AppShell
      treeSlug={activeTree.slug}
      userEmail={user.email}
      isAdmin={Boolean(verifiedAdmin)}
    >
      <DashboardClient
        tree={{
          id: activeTree.id,
          slug: activeTree.slug,
          title: activeTree.title,
          theme: activeTree.theme,
          kind: activeTree.kind ?? "gift",
          itemName: activeTree.item_name ?? "Gift box",
          itemIcon: activeTree.item_icon ?? "gift",
          goalAmountKobo: activeTree.goal_amount_kobo ?? null,
          coverImageUrl: activeTree.cover_image_url ?? null,
          cardTemplate: activeTree.card_template ?? "blocks",
          cardAccent: activeTree.card_accent ?? "forest",
          cardCaption: activeTree.card_caption ?? null,
          updatedAt: activeTree.created_at ?? null,
          totalBoxes,
          giftCount: gifts.length,
          totalRaisedKobo,
          weekRaisedKobo,
          availableBalanceKobo,
          recentGifts: gifts.slice(0, 6),
        }}
      />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <DashboardSkeletonBody />
        </AppShell>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
