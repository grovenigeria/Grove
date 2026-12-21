import { readFileSync } from "fs";
import path from "path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

let cachedFont: Buffer | null = null;
let cachedTreeDataUri: string | null = null;

function getCaprasimoFont(): Buffer {
  if (!cachedFont) {
    cachedFont = readFileSync(
      path.join(process.cwd(), "src", "assets", "Caprasimo-Regular.ttf")
    );
  }
  return cachedFont;
}

function getTreeDataUri(): string {
  if (!cachedTreeDataUri) {
    const buf = readFileSync(path.join(process.cwd(), "public", "Tree-growth-3.png"));
    cachedTreeDataUri = `data:image/png;base64,${buf.toString("base64")}`;
  }
  return cachedTreeDataUri;
}

function GroveWordmarkCream() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "2px" }}>
      <span
        style={{
          fontFamily: "Caprasimo",
          fontSize: "76px",
          lineHeight: 1,
          color: "#FFF6E5",
          letterSpacing: "-0.02em",
        }}
      >
        Gr
      </span>
      <svg
        width="64"
        height="72"
        viewBox="0 0 64 72"
        fill="none"
        style={{ marginLeft: "-2px", marginRight: "-2px" }}
      >
        {/* Short curved string running up toward the "r" */}
        <path
          d="M32 18 C26 10, 14 12, 4 22"
          stroke="#FFF6E5"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Tiny cap */}
        <rect
          x="25"
          y="16"
          width="14"
          height="7"
          rx="2.5"
          fill="#FFE27A"
          stroke="#111111"
          strokeWidth="2"
        />
        {/* Orange round ornament with 2px ink outline */}
        <circle
          cx="32"
          cy="43"
          r="20"
          fill="#FF6B35"
          stroke="#111111"
          strokeWidth="2.5"
        />
      </svg>
      <span
        style={{
          fontFamily: "Caprasimo",
          fontSize: "76px",
          lineHeight: 1,
          color: "#FFF6E5",
          letterSpacing: "-0.02em",
        }}
      >
        ve
      </span>
    </div>
  );
}

export function renderDefaultOgImage() {
  const fontData = getCaprasimoFont();
  const treeSrc = getTreeDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#12372A",
          padding: "60px",
          color: "#FFF6E5",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            width: "600px",
            gap: "24px",
          }}
        >
          <GroveWordmarkCream />
          <div
            style={{
              fontFamily: "Caprasimo",
              fontSize: "58px",
              lineHeight: 1.08,
              color: "#FFF6E5",
            }}
          >
            Send a gift they can see.
          </div>
          <div
            style={{
              fontSize: "24px",
              fontWeight: 600,
              color: "#7BD389",
            }}
          >
            Your name and wish hang on their tree.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "440px",
            height: "480px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={treeSrc}
            alt="Grove gift tree"
            width={430}
            height={430}
            style={{ objectFit: "contain" }}
          />
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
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

export function renderTreeOgImage(params: {
  title: string;
  purposeLabel: string;
  goalPct: number | null;
}) {
  const fontData = getCaprasimoFont();
  const treeSrc = getTreeDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#12372A",
          padding: "60px",
          color: "#FFF6E5",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "610px",
            height: "490px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <GroveWordmarkCream />
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                backgroundColor: "#7BD389",
                color: "#111111",
                borderRadius: "999px",
                border: "2.5px solid #111111",
                padding: "8px 18px",
                fontSize: "20px",
                fontWeight: 700,
              }}
            >
              {params.purposeLabel}
            </div>
            <div
              style={{
                fontFamily: "Caprasimo",
                fontSize: "52px",
                lineHeight: 1.06,
                color: "#FFF6E5",
              }}
            >
              {params.title}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {params.goalPct !== null && (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#FFE27A" }}>
                  Goal progress: {params.goalPct}%
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "22px",
                    borderRadius: "999px",
                    border: "2.5px solid #111111",
                    backgroundColor: "#FFF6E5",
                    display: "flex",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(4, Math.min(100, params.goalPct))}%`,
                      height: "100%",
                      backgroundColor: "#FF6B35",
                    }}
                  />
                </div>
              </div>
            )}
            <div style={{ fontSize: "26px", fontWeight: 700, color: "#7BD389" }}>
              Drop a gift on this tree
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "430px",
            height: "480px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={treeSrc}
            alt="Grove gift tree"
            width={420}
            height={420}
            style={{ objectFit: "contain" }}
          />
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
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
