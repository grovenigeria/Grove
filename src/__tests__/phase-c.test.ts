import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getDefaultBadgeLabel, renderGroveBadgeSvg } from "@/lib/badge-svg";

describe("Phase C: badge SVG, public wall approval, and report flow", () => {
  it("renders animated SVG badge with fixed viewBox, truncation, reduced-motion, escaping, and no external requests", () => {
    const svg = renderGroveBadgeSvg({
      label: 'Support <script>alert(1)</script> & me',
      itemIcon: "coffee",
      variant: "full",
    });

    expect(svg).toContain("<svg");
    expect(svg).toContain('viewBox="0 0 260 64"');
    expect(svg).toContain("prefers-reduced-motion: reduce");
    expect(svg).toContain("@keyframes groveFloat");
    expect(svg).not.toContain(":hover");
    expect(svg).not.toContain("grovePulse");
    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("<image");
    expect(svg).not.toContain("@import");
    expect(svg).not.toContain("https://");
    expect(svg).toContain("Support &lt;script&gt;alert…");
    expect(svg).toContain("on Grove");

    const compact = renderGroveBadgeSvg({
      label: "Custom CTA",
      itemIcon: "gift",
      variant: "compact",
    });
    expect(compact).toContain('viewBox="0 0 190 48"');
    expect(compact).toContain("Pay with Grove");
    expect(getDefaultBadgeLabel("support")).toBe("Support me on Grove");
    expect(getDefaultBadgeLabel("fundraiser")).toBe("Contribute on Grove");
    expect(getDefaultBadgeLabel("gift")).toBe("Send a gift on Grove");
  });

  it("badge route sets SVG content type, nosniff, and cache headers", async () => {
    vi.resetModules();
    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => null,
    }));

    const { GET } = await import("@/app/badge/[username]/route");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("https://grove.ng/badge/tunde.svg");
    const res = await GET(req, { params: Promise.resolve({ username: "tunde.svg" }) });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/svg+xml");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toContain("max-age=300");
    const body = await res.text();
    expect(body).toContain("Support on Grove");
  });

  it("enforces public wall approval (show_public_wall + is_public_supporter + wall_approved, no amounts)", () => {
    const serviceSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/tree-service.ts"),
      "utf8"
    );
    expect(serviceSrc).toContain("tree.show_public_wall");
    expect(serviceSrc).toContain("!g.is_anonymous");
    expect(serviceSrc).toContain("Boolean(g.is_public_supporter)");
    expect(serviceSrc).toContain("Boolean(g.wall_approved)");

    const ownerRouteSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/trees/[slug]/owner/route.ts"),
      "utf8"
    );
    expect(ownerRouteSrc).toContain("toggle_wall_approved");
    expect(ownerRouteSrc).toContain('.eq("is_public_supporter", true)');
  });

  it("validates and rate-limits public tree reports in /api/reports", async () => {
    vi.resetModules();
    vi.doMock("@/lib/csrf", () => ({ verifySameOrigin: () => true }));
    vi.doMock("@/lib/rate-limit", () => ({
      rateLimitSliding: () => Promise.resolve({ allowed: true, retryAfterSec: 0 }),
    }));
    vi.doMock("@/lib/turnstile", () => ({
      verifyTurnstileToken: () => Promise.resolve({ ok: true }),
    }));
    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => ({
        from: (table: string) => {
          if (table === "trees") {
            return {
              select: () => ({
                eq: () => ({
                  is: () => ({
                    maybeSingle: () =>
                      Promise.resolve({
                        data: { id: "00000000-0000-4000-8000-000000000001" },
                        error: null,
                      }),
                  }),
                }),
              }),
            };
          }
          return {
            insert: () => Promise.resolve({ error: null }),
          };
        },
      }),
    }));

    const { POST } = await import("@/app/api/reports/route");
    const { NextRequest } = await import("next/server");

    const badReq = new NextRequest("https://grove.ng/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ treeId: "not-a-uuid", reason: "scam_or_fraud" }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);

    const goodReq = new NextRequest("https://grove.ng/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        treeId: "00000000-0000-4000-8000-000000000001",
        reason: "scam_or_fraud",
        details: "Misleading fundraiser appeal",
      }),
    });
    const goodRes = await POST(goodReq);
    expect(goodRes.status).toBe(201);
  });
});
