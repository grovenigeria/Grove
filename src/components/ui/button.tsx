import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "secondary" | "outline" | "destructive" | "ghost";
  size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      default:
        "border-[2px] border-[#111] bg-white text-[#111] shadow-[3px_3px_0_#111] hover:bg-[#FFF6E5] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
      primary:
        "border-[2px] border-[#111] bg-[#FF6B35] text-[#111] shadow-[3px_3px_0_#111] hover:bg-[#ff7f50] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
      secondary:
        "border-[2px] border-[#111] bg-[#7BD389] text-[#111] shadow-[3px_3px_0_#111] hover:bg-[#8de09a] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
      outline:
        "border-[2px] border-[#111] bg-[#FFF6E5] text-[#111] hover:bg-white",
      destructive:
        "border-[2px] border-[#111] bg-[#D9381E] text-white shadow-[3px_3px_0_#111] hover:bg-[#c03018] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
      ghost: "border-[2px] border-transparent bg-transparent text-[#111] hover:bg-[#111]/5",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-8 px-3 text-xs rounded-[10px]",
      md: "h-10 px-4 text-sm rounded-[12px]",
      lg: "h-11 px-5 text-sm rounded-[12px]",
      icon: "h-9 w-9 rounded-[10px]",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-body font-bold transition-all disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
