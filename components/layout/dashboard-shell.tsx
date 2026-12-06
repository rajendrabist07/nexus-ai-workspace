"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Sidebar from "@/components/layout/sidebar";
import Navbar from "@/components/layout/navbar";

interface DashboardShellProps {
  workspaceName: string;
  creditsUsed: number;
  monthlyCredits: number;
  tier: string;
  userName?: string | null;
  userEmail?: string | null;
  children: React.ReactNode;
}

export function DashboardShell({
  workspaceName,
  creditsUsed,
  monthlyCredits,
  tier,
  userName,
  userEmail,
  children,
}: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNavOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      {/* Desktop Sidebar */}
      <Sidebar
        workspaceName={workspaceName}
        creditsUsed={creditsUsed}
        monthlyCredits={monthlyCredits}
        tier={tier}
      />

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="border-border bg-card text-foreground absolute top-3 right-3 z-20 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar
              workspaceName={workspaceName}
              creditsUsed={creditsUsed}
              monthlyCredits={monthlyCredits}
              tier={tier}
              mobile
              onNavigate={() => setMobileNavOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          userName={userName}
          userEmail={userEmail}
          onOpenMobileMenu={() => setMobileNavOpen(true)}
        />
        <main className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
