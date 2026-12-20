import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  const treeBuffer = readFileSync(join(process.cwd(), "public", "Tree-growth-3.png"));
  const treeSrc = `data:image/png;base64,${treeBuffer.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFF6E5",
          borderRadius: "7px",
          padding: "2px",
        }}
      >
        <img
          src={treeSrc}
          alt="Grove"
          width={28}
          height={28}
          style={{ objectFit: "contain" }}
        />
      </div>
    ),
    { ...size }
  );
}
