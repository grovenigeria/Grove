"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type SkeletonVariant = "line" | "block" | "circle" | "button" | "card";

const VARIANT_CLASSES: Record<SkeletonVariant, string> = {
  line: "h-4 w-full rounded-[8px] border-[1.5px] border-[#111]/25 bg-[#F2E5CC]",
  block: "rounded-[14px] border-[2px] border-[#111] bg-[#F2E5CC]",
  circle: "rounded-full border-[2px] border-[#111] bg-[#F2E5CC]",
  button: "min-h-[44px] rounded-[14px] border-[2px] border-[#111] bg-[#F2E5CC]",
  card: "rounded-[16px] border-[2px] border-[#111] bg-[#F2E5CC] shadow-[3px_3px_0_#111]",
};

export function Skeleton({
  variant = "block",
  className = "",
}: {
  variant?: SkeletonVariant;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`grove-shimmer ${VARIANT_CLASSES[variant]} ${className}`}
    />
  );
}

/**
 * Delays showing a skeleton by `delayMs` (~150ms) so fast loads do not flicker.
 */
export function useDelayedPending(pending: boolean, delayMs = 150): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pending) {
      const resetId = setTimeout(() => setVisible(false), 0);
      return () => clearTimeout(resetId);
    }
    const id = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(id);
  }, [pending, delayMs]);

  return pending && visible;
}

export function DelayedSkeleton({
  pending,
  delayMs = 150,
  fallback,
  children,
}: {
  pending: boolean;
  delayMs?: number;
  fallback: ReactNode;
  children?: ReactNode;
}) {
  const showSkeleton = useDelayedPending(pending, delayMs);
  if (pending) {
    return showSkeleton ? <>{fallback}</> : null;
  }
  return <>{children}</>;
}

export function ButtonSpinner({ className = "h-4 w-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin shrink-0 ${className}`} aria-hidden="true" />;
}
