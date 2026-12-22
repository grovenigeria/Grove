import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "dark";
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-[#FFF6E5] text-[#111]",
    success: "bg-[#7BD389] text-[#111]",
    warning: "bg-[#FFE27A] text-[#111]",
    danger: "bg-[#FF6B35] text-[#111]",
    info: "bg-[#A8D8EA] text-[#111]",
    dark: "bg-[#12372A] text-[#FFF6E5]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border-[1.5px] border-[#111] px-2.5 py-0.5 text-[11px] font-bold leading-tight whitespace-nowrap",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
