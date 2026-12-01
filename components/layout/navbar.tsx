"use client";

import Link from "next/link";
import { Moon, Sparkles, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { CommandPalette } from "@/components/layout/command-palette";
import { UserButton } from "@/components/auth/user-button";

interface NavbarProps {
  userName?: string | null;
  userEmail?: string | null;
}

export default function Navbar({ userName, userEmail }: NavbarProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <header className="border-border bg-card/80 flex h-16 items-center justify-between border-b px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <CommandPalette />
        <Link
          href="/marketing"
          className="text-muted-foreground hover:text-foreground hidden items-center gap-1.5 text-xs font-medium transition md:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
          <span>Product Tour</span>
        </Link>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="border-border bg-secondary/60 hover:bg-accent rounded-lg border p-2 transition"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-zinc-700" />
          )}
        </button>

        {userEmail ? (
          <UserButton userName={userName} userEmail={userEmail} />
        ) : (
          <Link
            href="/login"
            className="bg-primary text-primary-foreground rounded-lg px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
