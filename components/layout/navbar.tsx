"use client";

import Link from "next/link";
import { Menu, Moon, Sparkles, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { CommandPalette } from "@/components/layout/command-palette";
import { UserButton } from "@/components/auth/user-button";

interface NavbarProps {
  userName?: string | null;
  userEmail?: string | null;
  onOpenMobileMenu?: () => void;
}

export default function Navbar({
  userName,
  userEmail,
  onOpenMobileMenu,
}: NavbarProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <header className="border-border bg-card/80 flex h-16 items-center justify-between border-b px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="border-border bg-secondary hover:bg-accent inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
        <CommandPalette />
        <Link
          href="/#architecture"
          className="text-muted-foreground hover:text-foreground hidden items-center gap-1.5 text-xs font-medium transition md:inline-flex"
        >
          <Sparkles className="text-brand h-3.5 w-3.5" />
          <span>Architecture</span>
        </Link>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="border-border bg-secondary hover:bg-accent inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition sm:min-h-9 sm:min-w-9"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="text-brand h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {userEmail ? (
          <UserButton userName={userName} userEmail={userEmail} />
        ) : (
          <Link
            href="/login"
            className="bg-brand text-brand-foreground rounded-lg px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
