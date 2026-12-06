"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface DemoLoginButtonProps {
  label?: string;
  className?: string;
  redirectTo?: string;
}

export function DemoLoginButton({
  label = "Live Demo Login",
  className,
  redirectTo = "/",
}: DemoLoginButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleDemoLogin() {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        redirectTo?: string;
      };
      if (!res.ok || !data.success) {
        toast.error(data.message ?? "Unable to launch demo session");
        return;
      }
      toast.success("Isolated demo workspace provisioned");
      window.location.assign(data.redirectTo ?? redirectTo);
    } catch {
      toast.error("Failed to reach authentication server");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleDemoLogin()}
      disabled={loading}
      className={
        className ??
        "border-border bg-secondary hover:bg-accent inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60"
      }
    >
      {loading ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Provisioning Demo...</span>
        </>
      ) : (
        <>
          <Sparkles className="text-brand h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
