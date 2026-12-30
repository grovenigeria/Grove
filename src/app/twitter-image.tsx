import { renderDefaultOgImage, OG_SIZE } from "@/lib/og-render";

export const alt = "Grove — Collect gifts, donations and contributions with one link";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function DefaultTwitterImage() {
  return renderDefaultOgImage();
}
