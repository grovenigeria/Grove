import type { ShareCardAccent, ShareCardTemplate, TreeKind } from "@/lib/types";
import type { ShareCardFormat } from "@/lib/share-card-types";

export interface ShareCardUrlParams {
  slug: string;
  format: ShareCardFormat;
  width?: 360 | 720;
  template: ShareCardTemplate;
  accent: ShareCardAccent;
  caption?: string | null;
  coverImageUrl?: string | null;
  title?: string | null;
  stageNumber?: number;
  kind?: TreeKind;
  updatedAt?: string | null;
}

export function buildShareCardVersionKey(params: {
  template: ShareCardTemplate;
  accent: ShareCardAccent;
  caption?: string | null;
  coverImageUrl?: string | null;
  title?: string | null;
  stageNumber?: number;
  kind?: TreeKind;
  updatedAt?: string | null;
}): string {
  const raw = [
    params.template,
    params.accent,
    (params.caption ?? "").trim(),
    params.coverImageUrl ?? "",
    params.title ?? "",
    String(params.stageNumber ?? 1),
    params.kind ?? "gift",
    params.updatedAt ?? "",
  ].join("|");

  // Deterministic short FNV-1a hash so URLs stay compact and change whenever any input changes
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildShareCardUrl(params: ShareCardUrlParams): string {
  const search = new URLSearchParams();
  search.set("format", params.format);
  if (params.width === 360 || params.width === 720) {
    search.set("w", String(params.width));
  }
  search.set("template", params.template);
  search.set("accent", params.accent);
  search.set("caption", (params.caption ?? "").trim());
  search.set("v", buildShareCardVersionKey(params));
  return `/api/trees/${encodeURIComponent(params.slug)}/share?${search.toString()}`;
}
