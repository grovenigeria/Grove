import { readFileSync } from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getPublicTreePayload } from "@/lib/tree-service";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import { getGrowthStage } from "@/lib/growth";
import { computeDeterministicOrnamentPlacements } from "@/lib/tree-placement";

const FORMATS = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
} as const;

let cachedFont: Buffer | null = null;
const pngDataUriCache = new Map<string, string>();

function getFont(): Buffer {
  if (!cachedFont) {
    cachedFont = readFileSync(
      path.join(process.cwd(), "src", "assets", "Caprasimo-Regular.ttf")
    );
  }
  return cachedFont;
}

async function getPngDataUri(relPath: string): Promise<string> {
  const existing = pngDataUriCache.get(relPath);
  if (existing) return existing;
  const fullPath = path.join(process.cwd(), "public", relPath);
  const pngBuf = await sharp(fullPath).png().toBuffer();
  const uri = `data:image/png;base64,${pngBuf.toString("base64")}`;
  pngDataUriCache.set(relPath, uri);
  return uri;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const fmtParam = req.nextUrl.searchParams.get("format");
  const formatKey: keyof typeof FORMATS =
    fmtParam === "story" || fmtParam === "square" ? fmtParam : "og";
  const { width, height } = FORMATS[formatKey];

  const payload =
    slug.toLowerCase() === "demo"
      ? DEMO_TREE_PAYLOAD
      : await getPublicTreePayload(slug);

  if (!payload || !payload.tree.is_active || payload.tree.is_frozen) {
    return new Response("Not found", { status: 404 });
  }

  const stage = getGrowthStage(payload.totalBoxes);
  const ornamentBucket = Math.floor(payload.gifts.length / 5);
  const cacheTag = `"${payload.tree.id}-s${stage.stageNumber}-b${ornamentBucket}-${formatKey}"`;

  const stageDataUri = await getPngDataUri(`tree/stage-${stage.stageNumber}.webp`);
  const ornUris = await Promise.all(
    [1, 2, 3, 4, 5].map((n) => getPngDataUri(`tree/ornaments/orn-${n}.webp`))
  );

  const visibleGifts = payload.gifts.slice(0, 40);
  const placements = computeDeterministicOrnamentPlacements(
    visibleGifts.map((g, i) => g.slot_index ?? i),
    stage.stageNumber
  );

  const treeBoxW = formatKey === "og" ? 440 : formatKey === "square" ? 460 : 820;
  const treeBoxH = Math.round((treeBoxW * 5) / 4);

  const fontData = getFont();
  const isVertical = formatKey === "story";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: isVertical ? "column" : "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#12372A",
          padding:
            formatKey === "story"
              ? "84px 64px"
              : formatKey === "square"
                ? "64px"
                : "56px 60px",
          color: "#FFF6E5",
        }}
      >
        {/* Text Block */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: "20px",
            width: isVertical ? "100%" : formatKey === "square" ? "440px" : "580px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                backgroundColor: "#7BD389",
                color: "#111111",
                border: "2.5px solid #111111",
                borderRadius: "999px",
                padding: "8px 20px",
                fontSize: "22px",
                fontWeight: 700,
              }}
            >
              {`${stage.name} · ${payload.totalBoxes} ${
                payload.totalBoxes === 1 ? "box" : "boxes"
              }`}
            </div>
          </div>

          <div
            style={{
              fontFamily: "Caprasimo",
              fontSize: formatKey === "story" ? "64px" : "54px",
              lineHeight: 1.06,
              color: "#FFF6E5",
            }}
          >
            {payload.tree.title}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "28px",
              fontWeight: 700,
              color: "#FFE27A",
            }}
          >
            {`grove.ng/${payload.tree.slug}`}
          </div>
        </div>

        {/* Realistic Stage Tree + Deterministic Ornaments */}
        <div
          style={{
            position: "relative",
            display: "flex",
            width: `${treeBoxW}px`,
            height: `${treeBoxH}px`,
            borderRadius: "28px",
            overflow: "hidden",
            border: "4px solid #111111",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={stageDataUri}
            alt=""
            width={treeBoxW}
            height={treeBoxH}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          {visibleGifts.map((gift, idx) => {
            const slot = gift.slot_index ?? idx;
            const pos = placements.get(slot);
            if (!pos) return null;
            const ornSrc = ornUris[pos.ornamentNumber - 1];
            const size = formatKey === "og" ? 45 : 60;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={gift.id}
                src={ornSrc}
                alt=""
                width={size}
                height={size}
                style={{
                  position: "absolute",
                  left: `${Math.round((pos.xPct / 100) * treeBoxW - size / 2)}px`,
                  top: `${Math.round((pos.yPct / 100) * treeBoxH - size / 2)}px`,
                }}
              />
            );
          })}
        </div>
      </div>
    ),
    {
      width,
      height,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
        ETag: cacheTag,
      },
      fonts: [
        {
          name: "Caprasimo",
          data: fontData,
          style: "normal",
          weight: 400,
        },
      ],
    }
  );
}
