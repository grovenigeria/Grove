"use client";

import * as React from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* AdminButton                                                                */
/* -------------------------------------------------------------------------- */

export interface AdminButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "destructive" | "ghost" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

export const AdminButton = React.forwardRef<HTMLButtonElement, AdminButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const variants: Record<NonNullable<AdminButtonProps["variant"]>, string> = {
      primary:
        "border border-[#12372A] bg-[#12372A] text-[#FFF6E5] shadow-[0_1px_2px_rgba(17,17,17,0.08)] hover:bg-[#174636] active:bg-[#0e2b21]",
      secondary:
        "border border-[#E5DDD0] bg-[#FBF3E4] text-[#111] shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:bg-[#F5E9D4] active:bg-[#EFE0C5]",
      outline:
        "border border-[#E5DDD0] bg-white text-[#111] shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:bg-[#FAF6EE] active:bg-[#F3ECE0]",
      destructive:
        "border border-[#DC2626] bg-[#DC2626] text-white shadow-[0_1px_2px_rgba(17,17,17,0.08)] hover:bg-[#B91C1C] active:bg-[#991B1B]",
      ghost:
        "border border-transparent bg-transparent text-[#111]/80 hover:bg-[#111]/5 hover:text-[#111] active:bg-[#111]/10",
    };

    const sizes: Record<NonNullable<AdminButtonProps["size"]>, string> = {
      sm: "min-h-[44px] sm:min-h-[34px] px-3 text-xs rounded-[10px]",
      md: "min-h-[44px] sm:min-h-[38px] px-4 text-sm rounded-[12px]",
      lg: "min-h-[44px] px-5 text-sm rounded-[12px]",
      icon: "h-11 w-11 sm:h-9 sm:w-9 rounded-[10px]",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-body font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF6E5] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
AdminButton.displayName = "AdminButton";

/* -------------------------------------------------------------------------- */
/* AdminCard                                                                  */
/* -------------------------------------------------------------------------- */

export function AdminCard({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[12px] border border-[#E5DDD0] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04),0_4px_12px_rgba(17,17,17,0.03)]",
        className
      )}
      {...props}
    />
  );
}

export function AdminCardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1 border-b border-[#EFE8DC] px-5 py-4", className)}
      {...props}
    />
  );
}

export function AdminCardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn("font-body text-base font-semibold tracking-tight text-[#111]", className)}
      {...props}
    />
  );
}

export function AdminCardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-xs text-[#111]/60", className)}
      {...props}
    />
  );
}

export function AdminCardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

/* -------------------------------------------------------------------------- */
/* StatusChip                                                                 */
/* -------------------------------------------------------------------------- */

export type StatusChipVariant = "success" | "warning" | "danger" | "neutral" | "info" | "accent";

export function StatusChip({
  variant = "neutral",
  className,
  children,
}: {
  variant?: StatusChipVariant;
  className?: string;
  children: React.ReactNode;
}) {
  const styles: Record<StatusChipVariant, string> = {
    success: "border-[#B7DFC0] bg-[#ECF8EF] text-[#125B33]",
    warning: "border-[#F3D299] bg-[#FEF6E6] text-[#8F5300]",
    danger: "border-[#F5B8B4] bg-[#FEF2F2] text-[#B91C1C]",
    neutral: "border-[#E5DDD0] bg-[#FAF6EE] text-[#111]/75",
    info: "border-[#C7DCF5] bg-[#EFF6FF] text-[#1E40AF]",
    accent: "border-[#F8C3AD] bg-[#FFF1EB] text-[#B83B12]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* AdminSkeleton                                                              */
/* -------------------------------------------------------------------------- */

export function AdminSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse motion-reduce:animate-none rounded-[12px] bg-[#EFE8DC]",
        className
      )}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* AdminEmptyState                                                            */
/* -------------------------------------------------------------------------- */

export function AdminEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[#E5DDD0] bg-[#FAF6EE]/60 px-6 py-10 text-center">
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E5DDD0] bg-white text-[#12372A]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <p className="text-sm font-semibold text-[#111]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-[#111]/60">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* AdminConfirmDialog                                                         */
/* -------------------------------------------------------------------------- */

export function AdminConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
    >
      <div className="w-full max-w-md rounded-[12px] border border-[#E5DDD0] bg-white p-5 shadow-[0_10px_30px_rgba(17,17,17,0.16)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="admin-confirm-title"
              className="font-display text-xl text-[#12372A]"
            >
              {title}
            </h3>
            {description && (
              <p className="mt-1 text-xs text-[#111]/65">{description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => onOpenChange(false)}
            className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[#111]/55 hover:bg-[#FAF6EE] hover:text-[#111] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AdminButton
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </AdminButton>
          <AdminButton
            type="button"
            variant={destructive ? "destructive" : "primary"}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AdminButton>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* AdminDrawer                                                                */
/* -------------------------------------------------------------------------- */

export function AdminDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-drawer-title"
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E5DDD0] bg-white shadow-[-8px_0_24px_rgba(17,17,17,0.12)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#EFE8DC] px-5 py-4">
          <div className="min-w-0">
            <h3
              id="admin-drawer-title"
              className="truncate font-display text-xl text-[#12372A]"
            >
              {title}
            </h3>
            {description && (
              <p className="mt-0.5 text-xs text-[#111]/60">{description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => onOpenChange(false)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-[#111]/60 hover:bg-[#FAF6EE] hover:text-[#111] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
