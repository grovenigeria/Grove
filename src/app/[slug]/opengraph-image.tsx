import { ImageResponse } from "next/og";
import { getPublicTreePayload } from "@/lib/tree-service";
import { TREE_THEMES } from "@/lib/themes";

export const alt = "Grove Gift Tree";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const payload = await getPublicTreePayload(slug);

  const title = payload?.tree.title ?? "Grove Gift Tree";
  const giftCount = payload?.giftCount ?? 0;
  const theme =
    (payload ? TREE_THEMES[payload.tree.theme] : undefined) ??
    TREE_THEMES["grove-classic"];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: theme.bgCream,
          padding: "56px",
          border: "14px solid #111111",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "#C6FF3D",
              border: "5px solid #111111",
              boxShadow: "8px 8px 0 #111111",
              borderRadius: "16px",
              padding: "12px 28px",
              fontSize: "34px",
              fontWeight: 900,
              color: "#111111",
            }}
          >
            GROVE
          </div>

          <div
            style={{
              display: "flex",
              backgroundColor: "#FFD93D",
              border: "5px solid #111111",
              boxShadow: "8px 8px 0 #111111",
              borderRadius: "999px",
              padding: "12px 28px",
              fontSize: "26px",
              fontWeight: 800,
              color: "#111111",
            }}
          >
            {giftCount} {giftCount === 1 ? "Ornament" : "Ornaments"} on Tree
          </div>
        </div>

        {/* Center Title */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            backgroundColor: "#FFFFFF",
            border: "6px solid #111111",
            boxShadow: "12px 12px 0 #111111",
            borderRadius: "28px",
            padding: "42px",
          }}
        >
          <div
            style={{
              fontSize: "26px",
              fontWeight: 800,
              color: "#FF4D8D",
              textTransform: "uppercase",
            }}
          >
            /{slug}
          </div>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 900,
              lineHeight: 1.05,
              color: "#111111",
            }}
          >
            {title}
          </div>
        </div>

        {/* Bottom CTA */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontSize: "28px",
              fontWeight: 800,
              color: "#111111",
            }}
          >
            Tap to drop a gift & plant a wish!
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: theme.canopyPrimary,
              border: "5px solid #111111",
              borderRadius: "999px",
              padding: "10px 26px",
              fontSize: "24px",
              fontWeight: 800,
              color: "#111111",
            }}
          >
            grove.gifts
          </div>
        </div>
      </div>
    ),
    size
  );
}
