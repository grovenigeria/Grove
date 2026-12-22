import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedAdmin } from "@/lib/admin-auth";
import { formatNaira } from "@/lib/security";

async function DashboardContent() {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminClient();

  if (!supabase || !admin) {
    return (
      <div className="min-h-screen bg-[#FFF8E7] text-[#111]">
        <Navbar />
        <main className="mx-auto max-w-3xl px-4 py-12">
          <div className="nb-card rounded-2xl bg-white p-6">
            <h1 className="font-display text-2xl font-extrabold">
              Supabase Not Configured
            </h1>
            <p className="mt-2 text-sm font-medium">
              Add your Supabase credentials to <code>.env.local</code> to manage your
              trees, or explore the <Link href="/demo" className="underline font-bold">live demo tree</Link>.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const verifiedAdmin = await getVerifiedAdmin();

  const { data: trees } = await admin
    .from("trees")
    .select("id, slug, title, theme, mode, created_at")
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const treeIds = (trees ?? []).map((t) => t.id);
  const { data: gifts } = treeIds.length
    ? await admin
        .from("gifts")
        .select("tree_id, amount_kobo")
        .in("tree_id", treeIds)
        .eq("status", "confirmed")
    : { data: [] };

  const totalsMap = new Map<string, { total: number; count: number }>();
  (gifts ?? []).forEach((g) => {
    const prev = totalsMap.get(g.tree_id) ?? { total: 0, count: 0 };
    totalsMap.set(g.tree_id, {
      total: prev.total + Number(g.amount_kobo ?? 0),
      count: prev.count + 1,
    });
  });

  return (
    <div className="min-h-screen bg-[#FFF8E7] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-[1200px] px-4 py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-[12px] border-[2px] border-[#111] bg-[#FFE9A8] px-3 py-1 text-xs font-bold">
              {user.email}
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
              Your Gift Trees
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {verifiedAdmin && (
              <Link
                href="/admin"
                className="nb-btn inline-flex min-h-[52px] items-center justify-center rounded-[12px] bg-[#FFE27A] px-5 text-base font-bold text-[#111]"
              >
                Admin
              </Link>
            )}
            <Link
              href="/new"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center rounded-[12px] bg-[#FF6B35] px-5 text-base font-bold text-[#111]"
            >
              Plant a tree
            </Link>
          </div>
        </div>

        {!trees || trees.length === 0 ? (
          <div className="nb-card rounded-[12px] bg-white p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-extrabold">
              No trees planted yet
            </h2>
            <p className="text-sm font-medium text-[#111]/75">
              Create your first shareable gift tree in 60 seconds.
            </p>
            <Link
              href="/new"
              className="nb-btn inline-flex min-h-[52px] items-center justify-center rounded-[12px] bg-[#FF6B35] px-6 font-bold text-base font-extrabold text-[#111]"
            >
              Create Your First Tree
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {trees.map((tree) => {
              const stats = totalsMap.get(tree.id) ?? { total: 0, count: 0 };
              return (
                <article
                  key={tree.id}
                  className="nb-card flex flex-col justify-between rounded-[12px] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-[12px] border-[2px] border-[#111] bg-[#FFE9A8] px-2.5 py-0.5 text-xs font-bold">
                        /{tree.slug}
                      </span>
                      <span className="text-xs font-bold text-[#111]/70">
                        {stats.count} {stats.count === 1 ? "gift" : "gifts"}
                      </span>
                    </div>
                    <h2 className="mt-3 font-display text-2xl font-extrabold">
                      {tree.title}
                    </h2>
                    <p className="mt-2 font-body tabular-nums text-lg font-bold text-[#1F3D2B]">
                      {formatNaira(stats.total)} raised
                    </p>
                  </div>

                  <div className="mt-5 flex items-center gap-2">
                    <Link
                      href={`/${tree.slug}`}
                      className="nb-btn inline-flex min-h-[48px] flex-1 items-center justify-center rounded-[12px] bg-[#FF6B35] px-4 text-sm font-extrabold text-[#111]"
                    >
                      Open Tree & Owner View
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF8E7] text-[#111]">
          <Navbar />
          <main className="mx-auto max-w-5xl px-4 py-12">
            <div className="nb-card rounded-2xl bg-white p-8 text-center font-body tabular-nums text-sm font-bold">
              Loading dashboard...
            </div>
          </main>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
