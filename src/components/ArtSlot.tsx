"use client";

import { useState } from "react";
import Image from "next/image";

interface ArtSlotProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  slotName: string;
  bgHex?: string;
  className?: string;
  bordered?: boolean;
  priority?: boolean;
  sizes?: string;
  blend?: boolean;
}

/**
 * Renders optimized artwork from /public/* via next/image with no border or background box.
 */
export function ArtSlot({
  src,
  alt,
  width,
  height,
  slotName,
  bgHex = "transparent",
  className = "",
  priority = false,
  sizes = "(max-width: 768px) 100vw, 50vw",
  blend = true,
}: ArtSlotProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex w-full items-center justify-center p-6 text-center ${className}`}
        style={{ backgroundColor: bgHex }}
      >
        <span className="rounded-full border-[2px] border-[#111] bg-[#FFF6E5] px-4 py-1.5 font-body tabular-nums text-xs font-bold text-[#111]">
          {slotName}
        </span>
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center overflow-hidden bg-transparent ${className}`}>
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        loading={priority ? undefined : "lazy"}
        sizes={sizes}
        onError={() => setFailed(true)}
        className={`h-full w-full object-contain ${blend ? "mix-blend-multiply" : ""}`}
      />
    </div>
  );
}
