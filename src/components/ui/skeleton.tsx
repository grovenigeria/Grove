import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[12px] border-[1.5px] border-[#111]/15 bg-[#111]/10",
        className
      )}
      {...props}
    />
  );
}
