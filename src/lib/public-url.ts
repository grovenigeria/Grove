/**
 * Returns the canonical public base URL for shareable links, QR codes,
 * and embed snippets. Never uses window.location.origin so server and
 * client renders always produce identical strings.
 */
export function getPublicBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const base = raw && raw.length > 0 ? raw : "https://www.grove.ng";
  return base.replace(/\/+$/, "");
}
