import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";

export function AuthShell({ children }: { children: ReactNode }) {
  const securityPoints = [
    "HttpOnly, SameSite=Lax encrypted session cookies",
    "Brute-force rate limiting & CSRF origin protection",
    "Automatic multi-tenant workspace & RBAC provisioning",
    "Instant context-aware AI Copilot & Smart Docs access",
  ];

  return (
    <div className="bg-background text-foreground grid min-h-screen grid-cols-1 lg:grid-cols-2">
      <div className="border-border bg-card/40 relative hidden flex-col justify-between border-r p-12 lg:flex">
        <Link href="/">
          <BrandLogo />
        </Link>

        <div className="max-w-md space-y-6">
          <span className="border-border bg-secondary/70 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-indigo-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Enterprise-Grade Authentication</span>
          </span>

          <h2 className="text-3xl font-bold tracking-tight">
            One secure identity across your entire AI workspace.
          </h2>

          <ul className="space-y-3">
            {securityPoints.map((point) => (
              <li
                key={point}
                className="text-muted-foreground flex items-start gap-2.5 text-sm"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-muted-foreground flex items-center gap-2 text-xs">
          <Lock className="h-3.5 w-3.5" />
          <span>Protected by Nexus Auth • TLS &amp; Session Integrity</span>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="mb-6 lg:hidden">
          <Link href="/">
            <BrandLogo />
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}
