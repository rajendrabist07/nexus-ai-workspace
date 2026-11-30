import * as React from "react";

import { cn } from "@/lib/utils";

const ALERT_VARIANTS = {
  default: "border-foreground/10 text-foreground",
  destructive: "border-destructive/40 text-destructive",
  warning: "border-amber-500/40 text-amber-700 dark:text-amber-400",
  success: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
} as const;

export type AlertVariant = keyof typeof ALERT_VARIANTS;

function Alert({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & { variant?: AlertVariant }) {
  return (
    <div
      role="alert"
      data-slot="alert"
      className={cn(
        "rounded-lg border p-4 text-sm [&>svg+div]:translate-y-[-3px] [&>svg]:absolute",
        ALERT_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

function AlertTitle({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-medium leading-none tracking-tight", className)}
      {...props}
    />
  );
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-sm opacity-90", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
