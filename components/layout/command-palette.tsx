"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  CheckSquare,
  FileText,
  Layers,
  LayoutDashboard,
  Search,
  Settings,
  Workflow,
  X,
} from "lucide-react";

const QUICK_ITEMS = [
  { label: "Overview Dashboard", href: "/", icon: LayoutDashboard, group: "Navigation" },
  { label: "Workspaces", href: "/workspace", icon: Layers, group: "Navigation" },
  { label: "AI Copilot (RAG)", href: "/copilot", icon: Bot, group: "AI & Context" },
  { label: "Smart Docs", href: "/documents", icon: FileText, group: "AI & Context" },
  { label: "Task Board", href: "/tasks", icon: CheckSquare, group: "Execution" },
  { label: "Workflow Studio", href: "/workflows", icon: Workflow, group: "Execution" },
  { label: "Team & Billing Settings", href: "/settings", icon: Settings, group: "Workspace" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = QUICK_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase()),
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="border-border bg-secondary/60 text-muted-foreground hover:text-foreground hidden items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition sm:flex"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Quick search...</span>
        <kbd className="border-border bg-background rounded border px-1.5 py-0.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-24 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="bg-card text-card-foreground border-border w-full max-w-lg overflow-hidden rounded-xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-border flex items-center gap-2 border-b px-4 py-3">
          <Search className="text-muted-foreground h-4 w-4" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, AI copilot, docs, tasks..."
            className="w-full bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-muted-foreground hover:text-foreground rounded p-1"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-xs">
              No matching commands found.
            </p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    router.push(item.href);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="hover:bg-accent flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-indigo-500" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-muted-foreground text-[11px]">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
