import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "@/lib/csv";
import { detectSafeImageType, MAX_TREE_MEDIA_BYTES } from "@/lib/media-upload";

describe("Phase B hardening", () => {
  it("protects trees pricing/limit columns from direct client writes in SQL and code", () => {
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0013_phase_b_hardening.sql"),
      "utf8"
    );
    expect(migrationSql).toContain(
      "revoke insert, update, delete on table public.trees from anon, authenticated"
    );
    expect(migrationSql).toContain("box_price_kobo >= 10000 and box_price_kobo <= 1000000000");
    expect(migrationSql).toContain("max_boxes_per_gift >= 1 and max_boxes_per_gift <= 100000");
  });

  it("verifies PNG, JPEG, and WebP by file signature and rejects SVG or invalid buffers", () => {
    expect(MAX_TREE_MEDIA_BYTES).toBe(2 * 1024 * 1024);

    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectSafeImageType(png)).toEqual({ ext: "png", mime: "image/png" });

    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    expect(detectSafeImageType(jpeg)).toEqual({ ext: "jpg", mime: "image/jpeg" });

    const webp = Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.from([0x24, 0x00, 0x00, 0x00]),
      Buffer.from("WEBP"),
    ]);
    expect(detectSafeImageType(webp)).toEqual({ ext: "webp", mime: "image/webp" });

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(detectSafeImageType(svg)).toBeNull();

    const xmlSvg = Buffer.from('<?xml version="1.0"?><svg></svg>');
    expect(detectSafeImageType(xmlSvg)).toBeNull();

    const mediaRouteSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/trees/[slug]/media/route.ts"),
      "utf8"
    );
    expect(mediaRouteSrc).toContain("randomUUID()");
    expect(mediaRouteSrc).toContain("detectSafeImageType");
  });

  it("neutralizes spreadsheet formula prefixes in CSV exports and quotes fields properly", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe('"\'=CMD(\'calc\')"');
    expect(escapeCsvCell("+1234")).toBe('"\'+1234"');
    expect(escapeCsvCell("-1234")).toBe('"\'-1234"');
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell("\tcmd")).toBe('"\'\tcmd"');
    expect(escapeCsvCell("\rcmd")).toBe('"\'\rcmd"');
    expect(escapeCsvCell('Hello "Tunde"')).toBe('"Hello ""Tunde"""');

    const csv = buildCsv(["Name", "Message"], [["=Evil", "Normal \"quote\""]]);
    expect(csv).toBe('"Name","Message"\n"\'=Evil","Normal ""quote"""');
  });
});
