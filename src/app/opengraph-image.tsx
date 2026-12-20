import { ImageResponse } from "next/og";

export const alt = "Grove — Wetin you carry for me?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function DefaultOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFF6E5",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "24px",
          }}
        >
          <svg width="132" height="132" viewBox="0 0 64 64" fill="none">
            <path
              d="M47 20C43 14.5 36.8 11.5 30 11.5C18.4 11.5 9.5 20.4 9.5 32C9.5 43.6 18.4 52.5 30 52.5C41.2 52.5 49.5 44.5 50.3 33.5H37.5"
              stroke="#12372A"
              strokeWidth="8.5"
              strokeLinecap="butt"
            />
            <path
              d="M27 37C27 29.5 33.5 24.5 42 25.5C41 33.5 35 38.5 27 37Z"
              fill="#12372A"
            />
          </svg>
          <span
            style={{
              fontSize: "108px",
              fontWeight: 800,
              color: "#12372A",
              letterSpacing: "-0.02em",
            }}
          >
            Grove
          </span>
        </div>
        <div
          style={{
            marginTop: "24px",
            fontSize: "32px",
            fontWeight: 600,
            color: "#111111",
          }}
        >
          Send a gift they can see.
        </div>
      </div>
    ),
    { ...size }
  );
}
