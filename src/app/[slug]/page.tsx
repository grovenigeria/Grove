import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { PublicTreeView } from "@/components/PublicTreeView";
import { getPublicTreePayload } from "@/lib/tree-service";

interface TreePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ paid?: string; ref?: string; payment?: string }>;
}

export async function generateMetadata({ params }: TreePageProps): Promise<Metadata> {
  const { slug } = await params;
  const payload = await getPublicTreePayload(slug);
  if (!payload) {
    return { title: "Tree Not Found — Grove" };
  }

  return {
    title: `${payload.tree.title} — Grove`,
    description: `Drop a gift and plant a wish on ${payload.tree.title}. ${payload.giftCount} ornaments already on the tree!`,
    openGraph: {
      title: `${payload.tree.title} — Grove`,
      description: `Tap to drop an ornament and leave a wish on ${payload.tree.title}.`,
      type: "website",
    },
  };
}

async function TreeContent({ params, searchParams }: TreePageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const payload = await getPublicTreePayload(slug);

  if (!payload) {
    notFound();
  }

  return (
    <PublicTreeView
      initialPayload={payload}
      justPaid={sp.paid === "1"}
      paymentRef={sp.ref}
      paymentFailed={sp.payment === "failed"}
    />
  );
}

export default function TreePage({ params, searchParams }: TreePageProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Suspense
        fallback={
          <main className="mx-auto w-full max-w-4xl px-4 py-12">
            <div className="nb-card rounded-2xl bg-white p-8 text-center font-body tabular-nums text-sm font-bold">
              Growing tree...
            </div>
          </main>
        }
      >
        <TreeContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
