"use client";

import type { OrnamentType } from "@/lib/types";

interface OrnamentSvgProps {
  type: OrnamentType;
  size?: number;
  className?: string;
}

export function OrnamentSvg({ type, size = 54, className = "" }: OrnamentSvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Hanging loop */}
      <circle cx="24" cy="5.5" r="2.2" fill="#FFF8E7" stroke="#111111" strokeWidth="2.2" />

      {type === "leaf" && (
        <g>
          <path
            d="M25 10C36 10 40 20 38 31C35 40 25 43 16 39C9 35 8 24 13 16C17 11 21 10 25 10Z"
            fill="#111111"
            transform="translate(2, 2)"
          />
          <path
            d="M25 10C36 10 40 20 38 31C35 40 25 43 16 39C9 35 8 24 13 16C17 11 21 10 25 10Z"
            fill="#9DBF9E"
            stroke="#111111"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 13C23 22 21 30 17 37M23 23L30 20M22 29L29 28"
            stroke="#111111"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {type === "lantern" && (
        <g>
          <rect x="14" y="15" width="24" height="25" rx="7" fill="#111111" />
          <rect
            x="17"
            y="9"
            width="14"
            height="5"
            rx="2"
            fill="#FFD93D"
            stroke="#111111"
            strokeWidth="2.2"
          />
          <rect
            x="12"
            y="13"
            width="24"
            height="25"
            rx="7"
            fill="#FF6B35"
            stroke="#111111"
            strokeWidth="2.5"
          />
          <rect
            x="18"
            y="18"
            width="12"
            height="15"
            rx="4"
            fill="#FFD93D"
            stroke="#111111"
            strokeWidth="2.2"
          />
          <path
            d="M24 38V45M20 44H28"
            stroke="#111111"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {type === "fruit" && (
        <g>
          <circle cx="26" cy="29" r="14" fill="#111111" />
          <circle
            cx="24"
            cy="27"
            r="14"
            fill="#FFD93D"
            stroke="#111111"
            strokeWidth="2.5"
          />
          <path
            d="M24 13C24 9 29 7 33 9C32 13 28 15 24 13Z"
            fill="#9DBF9E"
            stroke="#111111"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {type === "heart" && (
        <g>
          <path
            d="M24 41C24 41 9 31.5 9 20.5C9 15.2 13 11.5 17.8 11.5C20.7 11.5 23 13 24 15.2C25 13 27.3 11.5 30.2 11.5C35 11.5 39 15.2 39 20.5C39 31.5 24 41 24 41Z"
            fill="#111111"
            transform="translate(2, 2)"
          />
          <path
            d="M24 41C24 41 9 31.5 9 20.5C9 15.2 13 11.5 17.8 11.5C20.7 11.5 23 13 24 15.2C25 13 27.3 11.5 30.2 11.5C35 11.5 39 15.2 39 20.5C39 31.5 24 41 24 41Z"
            fill="#FF6B35"
            stroke="#111111"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
