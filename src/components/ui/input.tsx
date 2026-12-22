import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-[12px] border-[2px] border-[#111] bg-[#FFF6E5] px-3 py-2 text-sm font-medium text-[#111] placeholder:text-[#111]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A] disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
