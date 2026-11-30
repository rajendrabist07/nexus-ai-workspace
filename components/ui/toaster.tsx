"use client";

import { Toaster as SonnerToaster, toast } from "sonner";

import { useTheme } from "@/components/theme/theme-provider";

/**
 * App-wide toast host. Rendered once near the root. Uses Sonner for
 * accessible, animated toasts and follows the active theme.
 */
function Toaster() {
  const { resolvedTheme } = useTheme();

  return (
    <SonnerToaster
      theme={resolvedTheme}
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "group toast border-foreground/10 bg-background text-foreground shadow-sm",
          description: "text-muted-foreground",
          actionButton: "bg-primary text-primary-foreground",
          cancelButton: "bg-muted text-muted-foreground",
        },
      }}
    />
  );
}

export { Toaster, toast };
