"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Moon, Sparkles, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { CommandPalette } from "@/components/layout/command-palette";
import { signOut } from "@/lib/auth-client";

interface NavbarProps {
  userName?: string | null;
  userEmail?: string | null;
}

export default function Navbar({ userName, userEmail }: NavbarProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const router = useRouter();

  const initial = (userName ?? userEmail ?? "N").charAt(0).toUpperCase();

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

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
          <div className="flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium">{userName ?? "Member"}</p>
              <p className="text-muted-foreground text-[11px]">{userEmail}</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
              {initial}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="border-border hover:bg-accent text-muted-foreground hover:text-foreground rounded-lg border p-2 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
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
