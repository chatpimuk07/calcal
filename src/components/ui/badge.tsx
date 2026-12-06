import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type BadgeVariant = "default" | "emerald" | "blue" | "amber" | "rose";

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-surface-muted text-muted-foreground",
  emerald:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20",
  blue: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20",
  amber:
    "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20",
  rose: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
}
