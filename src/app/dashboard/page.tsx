import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/AppShell";
import { DashboardClient } from "@/components/DashboardClient";
import { DashboardSkeletonBody } from "@/components/ui/skeletons";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedAdmin } from "@/lib/admin-auth";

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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const verifiedAdmin = await getVerifiedAdmin();

  const { data: trees } = await admin
    .from("trees")
    .select("id, slug, title, theme, created_at")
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
        "id, giver_name, is_anonymous, quantity, amount_kobo, fee_kobo, cover_fee, message, created_at"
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
  const totalRaisedKobo = gifts.reduce((sum, g) => sum + Number(g.amount_kobo || 0), 0);
  const totalFeesKobo = gifts.reduce(
    (sum, g) => sum + (g.cover_fee ? 0 : Number(g.fee_kobo || 0)),
    0
  );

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
      : Math.max(
          0,
          totalRaisedKobo -
            totalFeesKobo -
            (payoutsRes.data ?? [])
              .filter((p) => p.status === "pending" || p.status === "paid")
              .reduce((sum, p) => sum + Number(p.amount_kobo || 0), 0)
        );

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
          totalBoxes,
          giftCount: gifts.length,
          totalRaisedKobo,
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
