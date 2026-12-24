import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Cache Components dynamic auth boundaries", () => {
  it("awaits connection() before Supabase calls in dynamic Server Components", () => {
    const dashboard = readSrc("src/app/dashboard/page.tsx");
    expect(dashboard.indexOf("await connection()")).toBeGreaterThan(-1);
    expect(dashboard.indexOf("await connection()")).toBeLessThan(
      dashboard.indexOf("createServerSupabaseClient()")
    );

    const adminLayout = readSrc("src/app/admin/layout.tsx");
    expect(adminLayout.indexOf("await connection()")).toBeGreaterThan(-1);
    expect(adminLayout.indexOf("await connection()")).toBeLessThan(
      adminLayout.indexOf("getVerifiedAdmin()")
    );

    const slugPage = readSrc("src/app/[slug]/page.tsx");
    const treeContentSlice = slugPage.slice(slugPage.indexOf("async function TreeContent"));
    expect(treeContentSlice.indexOf("await connection()")).toBeGreaterThan(-1);
    expect(treeContentSlice.indexOf("await connection()")).toBeLessThan(
      treeContentSlice.indexOf("getPublicTreePayload(slug)")
    );
  });
});
