import type { ItemIconId, TreeKind } from "./types";

function escapeXml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function truncateBadgeLabel(raw: string, maxChars = 22): string {
  const clean = raw.trim().replace(/\s+/g, " ");
  if (!clean) return "Send a gift";
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

export function getDefaultBadgeLabel(kind: TreeKind | undefined): string {
  switch (kind) {
    case "support":
      return "Support me on Grove";
    case "fundraiser":
      return "Contribute on Grove";
    case "gift":
    default:
      return "Send a gift on Grove";
  }
}

export function renderGroveBadgeSvg(params: {
  label: string;
  itemIcon?: ItemIconId | string;
  variant?: "full" | "compact";
}): string {
  const isCompact = params.variant === "compact";

  if (isCompact) {
    const width = 190;
    const height = 48;
    const safeLabel = "Pay with Grove";

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeLabel}">
  <title>${safeLabel}</title>
  <style>
    .grove-mark { animation: groveFloat 2.8s ease-in-out infinite; }
    @keyframes groveFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .grove-mark { animation: none !important; }
    }
  </style>
  <rect x="4" y="4" width="182" height="40" rx="14" fill="#111111"/>
  <rect x="1.5" y="1.5" width="182" height="40" rx="14" fill="#12372A" stroke="#111111" stroke-width="3"/>
  <g class="grove-mark">
    <path d="M24 14 C23 11.5 26 10 29 11" stroke="#FFF6E5" stroke-width="2" stroke-linecap="round" fill="none"/>
    <circle cx="24" cy="22.5" r="7.5" fill="#FF6B35" stroke="#FFF6E5" stroke-width="1.8"/>
  </g>
  <text x="41" y="26.5" fill="#FFF6E5" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="800">${safeLabel}</text>
</svg>`;
  }

  const width = 260;
  const height = 64;
  const truncated = truncateBadgeLabel(params.label, 22);
  const safeLabel = escapeXml(truncated);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeLabel} on Grove">
  <title>${safeLabel} on Grove</title>
  <style>
    .grove-mark { animation: groveFloat 2.8s ease-in-out infinite; }
    @keyframes groveFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .grove-mark { animation: none !important; }
    }
  </style>
  <rect x="5" y="5" width="251" height="55" rx="14" fill="#12372A"/>
  <rect x="1.5" y="1.5" width="251" height="55" rx="14" fill="#FF6B35" stroke="#12372A" stroke-width="3"/>
  <circle cx="31" cy="29" r="20" fill="#FFF6E5" stroke="#12372A" stroke-width="2.2"/>
  <g class="grove-mark">
    <path d="M31 19 C30 15.5 34 14 37.5 16" stroke="#12372A" stroke-width="2" stroke-linecap="round" fill="none"/>
    <rect x="27.5" y="18.5" width="7" height="3.5" rx="1.2" fill="#FF6B35" stroke="#12372A" stroke-width="1.6"/>
    <circle cx="31" cy="31" r="9" fill="#FF6B35" stroke="#12372A" stroke-width="2"/>
  </g>
  <text x="61" y="27" fill="#12372A" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="14.5" font-weight="800">${safeLabel}</text>
  <text x="61" y="43" fill="#12372A" fill-opacity="0.85" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="11.5" font-weight="700">on Grove</text>
</svg>`;
}
