import * as React from "react";

import { cn } from "@/lib/utils";

const BADGE_VARIANTS = {
  default:
    "border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
  secondary:
    "border-transparent bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/80",
  destructive:
    "border-transparent bg-destructive text-white [a&]:hover:bg-destructive/90",
  outline: "border-foreground/30 text-foreground [a&]:hover:bg-muted",
  success:
    "border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 [a&]:hover:bg-emerald-500/25",
  warning:
    "border-transparent bg-amber-500/15 text-amber-600 dark:text-amber-400 [a&]:hover:bg-amber-500/25",
  muted: "border-transparent bg-muted text-muted-foreground [a&]:hover:bg-muted/80",
} as const;

export type BadgeVariant = keyof typeof BADGE_VARIANTS;

function Badge({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"span"> & { variant?: BadgeVariant }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-none whitespace-nowrap",
        BADGE_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
