import { renderDefaultOgImage, OG_SIZE } from "@/lib/og-render";

export const alt = "Grove - Send a gift they can see";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function DefaultTwitterImage() {
  return renderDefaultOgImage();
}
