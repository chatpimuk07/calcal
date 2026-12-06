import type { InputHTMLAttributes, LabelHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Label({
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "text-xs font-medium text-muted-foreground block mb-1.5",
        className
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-2xl border border-border bg-surface-muted/45 px-3.5 text-sm text-foreground placeholder:text-muted-foreground/75 transition-all focus:border-emerald-500/70 focus:bg-surface focus:outline-none focus:ring-3 focus:ring-emerald-500/15 disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}
