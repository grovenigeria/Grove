import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { PublicTreeView } from "@/components/PublicTreeView";
import { TreeLoadingFallback } from "@/components/TreeLoadingFallback";
import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import { getPlatformFeePercent } from "@/lib/env";
import { resolveTreeCta } from "@/lib/tree-config";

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

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://grove.gifts"
  ).replace(/\/$/, "");
  const ogImg = `${appUrl}/${slug}/opengraph-image?v=2`;

  const ctaText = resolveTreeCta(payload.tree.kind, payload.tree.cta_label);
  const metaDesc = `${ctaText} on ${payload.tree.title}.`;

  return {
    title: `${payload.tree.title} — Grove`,
    description: metaDesc,
    openGraph: {
      title: `${payload.tree.title} — Grove`,
      description: metaDesc,
      type: "website",
      images: [{ url: ogImg, width: 1200, height: 630, alt: payload.tree.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${payload.tree.title} — Grove`,
      description: metaDesc,
      images: [ogImg],
    },
  };
}

async function TreeContent({ params, searchParams }: TreePageProps) {
  await connection();
  const { slug } = await params;
  const sp = await searchParams;
  const payload =
    slug.toLowerCase() === "demo"
      ? DEMO_TREE_PAYLOAD
      : await getPublicTreePayload(slug);

  if (!payload) {
    notFound();
  }

  return (
    <PublicTreeView
      initialPayload={payload}
      justPaid={sp.paid === "1"}
      paymentRef={sp.ref}
      paymentFailed={sp.payment === "failed"}
      platformFeePercent={getPlatformFeePercent()}
    />
  );
}

export default function TreePage({ params, searchParams }: TreePageProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Suspense fallback={<TreeLoadingFallback />}>
        <TreeContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
