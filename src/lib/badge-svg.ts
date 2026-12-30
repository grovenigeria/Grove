import type { ItemIconId, TreeKind } from "./types";

function escapeXml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getIconPaths(icon: ItemIconId | string | undefined): string {
  switch (icon) {
    case "coffee":
      return '<path d="M10 2v2M14 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>';
    case "utensils":
      return '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>';
    case "heart":
      return '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>';
    case "hand-coins":
      return '<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/>';
    case "sprout":
      return '<path d="M7 20h10M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8Z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z"/>';
    case "book":
      return '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>';
    case "music":
      return '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>';
    case "gift":
    default:
      return '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>';
  }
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
  const rawLabel = isCompact
    ? "Pay with Grove"
    : params.label.trim().slice(0, 36) || "Support me on Grove";
  const safeLabel = escapeXml(rawLabel);

  const width = isCompact ? 176 : Math.max(220, Math.min(340, 84 + rawLabel.length * 8.4));
  const height = isCompact ? 42 : 52;
  const radius = 12;
  const iconPaths = getIconPaths(params.itemIcon);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeLabel}">
  <title>${safeLabel}</title>
  <style>
    .badge-card { transition: transform 160ms ease; }
    .badge-icon { animation: groveFloat 2.8s ease-in-out infinite; transform-origin: center; }
    .badge-dot { animation: grovePulse 2.4s ease-in-out infinite; }
    @keyframes groveFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    @keyframes grovePulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.55; }
    }
    @media (prefers-reduced-motion: reduce) {
      .badge-card, .badge-icon, .badge-dot {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect x="3" y="3" width="${width - 4}" height="${height - 4}" rx="${radius}" fill="#111111"/>
  <g class="badge-card">
    <rect x="1" y="1" width="${width - 4}" height="${height - 4}" rx="${radius}" fill="#12372A" stroke="#111111" stroke-width="1.5"/>
    <rect x="${isCompact ? 9 : 11}" y="${isCompact ? 7 : 9}" width="${isCompact ? 26 : 32}" height="${isCompact ? 26 : 32}" rx="8" fill="#FF6B35" stroke="#111111" stroke-width="1.2"/>
    <g class="badge-icon" transform="translate(${isCompact ? 13 : 17}, ${isCompact ? 11 : 15}) scale(${isCompact ? 0.75 : 0.85})" fill="none" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      ${iconPaths}
    </g>
    <text x="${isCompact ? 45 : 54}" y="${isCompact ? 25 : 31}" fill="#FFF6E5" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${isCompact ? 13 : 14.5}" font-weight="700">${safeLabel}</text>
    <circle class="badge-dot" cx="${width - 16}" cy="${Math.round(height / 2) - 1}" r="3.5" fill="#7BD389"/>
  </g>
</svg>`;
}
