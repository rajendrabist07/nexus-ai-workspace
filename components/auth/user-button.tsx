"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Layers, LogOut, Settings, ShieldCheck } from "lucide-react";
import { signOut } from "@/lib/auth-client";

interface UserButtonProps {
  userName?: string | null;
  userEmail: string;
}

export function UserButton({ userName, userEmail }: UserButtonProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const initial = (userName ?? userEmail).charAt(0).toUpperCase();

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function handleSignOut() {
    setOpen(false);
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open account menu"
        className="ring-indigo-500/40 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white ring-2 transition hover:opacity-90"
      >
        {initial}
      </button>

      {open && (
        <div className="bg-card text-card-foreground border-border absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border shadow-2xl">
          <div className="border-border border-b px-4 py-3">
            <p className="truncate text-xs font-semibold">
              {userName ?? "Workspace Member"}
            </p>
            <p className="text-muted-foreground truncate text-[11px]">
              {userEmail}
            </p>
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              Active Session
            </span>
          </div>

          <div className="p-1.5 text-xs">
            <Link
              href="/workspace"
              onClick={() => setOpen(false)}
              className="hover:bg-accent flex items-center gap-2.5 rounded-lg px-3 py-2 transition"
            >
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              <span>Switch Workspace</span>
            </Link>
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="hover:bg-accent flex items-center gap-2.5 rounded-lg px-3 py-2 transition"
            >
              <Settings className="h-3.5 w-3.5 text-indigo-400" />
              <span>Account &amp; Billing</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="hover:bg-accent flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-red-400 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
