import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const FORMAT_DIMS = [
  { format: "og", width: 1200, height: 630 },
  { format: "story", width: 1080, height: 1920 },
  { format: "square", width: 1080, height: 1080 },
] as const;

const BOX_COUNTS = [0, 5, 40, 1000] as const;
const ARTIFACT_DIR =
  "C:/Users/Zayd Tahir/.gemini/antigravity/brain/5b3a5ad1-83ed-4996-bc1b-8cd47e187649";

function parsePngDimensions(buf: Buffer): { width: number; height: number } {
  // PNG signature is 8 bytes; IHDR chunk starts at byte 8 (4 len + 4 'IHDR' + 4 width + 4 height)
  const sig = buf.subarray(0, 8).toString("hex");
  expect(sig).toBe("89504e470d0a1a0a");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

test.describe("Share cards (/api/trees/[slug]/share)", () => {
  for (const boxes of BOX_COUNTS) {
    for (const fmt of FORMAT_DIMS) {
      test(`renders ${fmt.format} (${fmt.width}x${fmt.height}) at ${boxes} boxes`, async ({
        request,
      }) => {
        const res = await request.get(
          `/api/trees/demo/share?format=${fmt.format}&simBoxes=${boxes}&simWishes=1`
        );
        expect(res.status()).toBe(200);
        expect(res.headers()["content-type"]).toContain("image/png");
        const buf = await res.body();
        const dims = parsePngDimensions(buf);
        expect(dims).toEqual({ width: fmt.width, height: fmt.height });
        if (fs.existsSync(ARTIFACT_DIR)) {
          fs.writeFileSync(
            path.join(ARTIFACT_DIR, `share-${fmt.format}-${boxes}.png`),
            buf
          );
        }
      });
    }
  }

  test("returns generic Grove card for banned/frozen or unknown trees", async ({
    request,
  }) => {
    const bannedRes = await request.get(
      "/api/trees/demo/share?format=og&simBanned=1"
    );
    expect(bannedRes.status()).toBe(200);
    expect(bannedRes.headers()["content-type"]).toContain("image/png");
    const bannedBuf = await bannedRes.body();
    expect(parsePngDimensions(bannedBuf)).toEqual({ width: 1200, height: 630 });

    const unknownRes = await request.get(
      "/api/trees/this-slug-definitely-does-not-exist-999/share?format=og"
    );
    expect(unknownRes.status()).toBe(200);
    expect(unknownRes.headers()["content-type"]).toContain("image/png");
    const unknownBuf = await unknownRes.body();
    expect(unknownBuf.equals(bannedBuf)).toBe(true);
  });
});
