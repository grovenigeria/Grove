"use client";

import { useState } from "react";

interface GiftBoxSvgProps {
  quantity: number;
  size?: number;
  className?: string;
  showBadge?: boolean;
}

function getBoxVariant(quantity: number): {
  artSrc: string;
  tier: "single" | "small" | "big" | "pile";
} {
  if (quantity >= 25) {
    return { artSrc: "/art/boxes/box-pile.png", tier: "pile" };
  }
  if (quantity >= 10) {
    return { artSrc: "/art/boxes/box-big-stack.png", tier: "big" };
  }
  if (quantity >= 2) {
    return { artSrc: "/art/boxes/box-small-stack.png", tier: "small" };
  }
  return { artSrc: "/art/boxes/box-1.png", tier: "single" };
}

export function GiftBoxSvg({
  quantity,
  size = 54,
  className = "",
  showBadge = true,
}: GiftBoxSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { artSrc, tier } = getBoxVariant(quantity);

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {!imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artSrc}
          alt={`${quantity} gift box${quantity > 1 ? "es" : ""}`}
          width={size}
          height={size}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Hanging loop */}
          <circle cx="32" cy="8" r="3" fill="#FFF6E5" stroke="#111" strokeWidth="2.5" />
          {/* Base box */}
          <rect
            x={tier === "pile" ? 10 : 14}
            y={tier === "single" ? 20 : 28}
            width={tier === "pile" ? 44 : 36}
            height={tier === "single" ? 30 : 26}
            rx="6"
            fill="#FF6B35"
            stroke="#111"
            strokeWidth="2.5"
          />
          {/* Ribbon */}
          <rect
            x="28"
            y={tier === "single" ? 20 : 28}
            width="8"
            height={tier === "single" ? 30 : 26}
            fill="#FFE27A"
            stroke="#111"
            strokeWidth="2"
          />
          {/* Lid */}
          <rect
            x={tier === "pile" ? 8 : 12}
            y={tier === "single" ? 14 : 22}
            width={tier === "pile" ? 48 : 40}
            height="9"
            rx="4"
            fill="#7BD389"
            stroke="#111"
            strokeWidth="2.5"
          />
          {/* Stacked second box for 2+ */}
          {tier !== "single" && (
            <g>
              <rect
                x="19"
                y="11"
                width="26"
                height="13"
                rx="4"
                fill="#A8D8EA"
                stroke="#111"
                strokeWidth="2.5"
              />
              <rect
                x="29"
                y="11"
                width="6"
                height="13"
                fill="#FF6B35"
                stroke="#111"
                strokeWidth="2"
              />
            </g>
          )}
          {/* Extra third box for 10+ */}
          {(tier === "big" || tier === "pile") && (
            <rect
              x="36"
              y="32"
              width="18"
              height="18"
              rx="4"
              fill="#E8B4A0"
              stroke="#111"
              strokeWidth="2.5"
            />
          )}
        </svg>
      )}

      {showBadge && quantity > 1 && (
        <span className="absolute -right-1.5 -bottom-1 rounded-full border-[2px] border-[#111] bg-[#FFE27A] px-1.5 py-0.5 text-[10px] leading-none font-bold text-[#111] tabular-nums">
          ×{quantity}
        </span>
      )}
    </div>
  );
}
