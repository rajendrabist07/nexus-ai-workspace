"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bot,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  LayoutDashboard,
  Settings,
  Sparkles,
  Workflow,
} from "lucide-react";
import { dashboardNav, type NavItem } from "@/config/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import { cn } from "@/lib/utils";

const ICONS: Record<NavItem["icon"], typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  workspace: Layers,
  copilot: Bot,
  docs: FileText,
  tasks: CheckSquare,
  workflows: Workflow,
  settings: Settings,
};

interface SidebarProps {
  workspaceName?: string;
  creditsUsed?: number;
  monthlyCredits?: number;
  tier?: string;
  mobile?: boolean;
  onNavigate?: () => void;
}

export default function Sidebar({
  workspaceName = "Nexus Core",
  creditsUsed = 0,
  monthlyCredits = 250,
  tier = "FREE",
  mobile = false,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const isCollapsed = mobile ? false : collapsed;

  const pct = Math.min(
    100,
    Math.round((creditsUsed / Math.max(1, monthlyCredits)) * 100),
  );

  return (
    <aside
      className={cn(
        "border-border bg-card text-card-foreground flex-col border-r transition-all duration-200",
        mobile ? "flex h-full w-full" : "hidden md:flex",
        !mobile && (isCollapsed ? "w-[72px]" : "w-64"),
      )}
    >
      <div
        className={cn(
          "border-border flex border-b",
          isCollapsed
            ? "flex-col items-center justify-center gap-1.5 px-2 py-2.5"
            : "h-16 flex-row items-center justify-between px-4",
        )}
      >
        <Link
          href="/"
          onClick={onNavigate}
          className={cn("overflow-hidden", isCollapsed && "flex justify-center")}
        >
          <BrandLogo showText={!isCollapsed} />
        </Link>
        {!mobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-md p-1.5 transition"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {!isCollapsed && (
        <div className="border-border border-b px-4 py-3">
          <p className="text-muted-foreground text-[10px] font-semibold tracking-wider uppercase">
            Active Workspace
          </p>
          <div className="mt-1 flex items-center justify-between">
            <span className="truncate text-sm font-medium">{workspaceName}</span>
            <span className="border-border bg-secondary text-brand rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold">
              {tier}
            </span>
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-1 p-3">
        {dashboardNav.map((item) => {
          const Icon = ICONS[item.icon];
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={isCollapsed ? item.title : undefined}
              className={cn(
                "group relative flex min-h-11 items-center rounded-lg py-2.5 text-sm font-medium transition",
                isCollapsed ? "justify-center px-0" : "justify-between px-3",
                active
                  ? "bg-secondary text-brand border-border border"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span>{item.title}</span>}
              </span>
              {!isCollapsed && item.badge && (
                <span className="border-border bg-secondary rounded border px-1.5 py-0.5 font-mono text-[10px]">
                  {item.badge}
                </span>
              )}
              {isCollapsed && (
                <span
                  role="tooltip"
                  className="border-border bg-popover text-popover-foreground pointer-events-none absolute left-full z-50 ml-2.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium opacity-0 shadow-md transition-opacity group-hover:opacity-100"
                >
                  {item.title}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {!isCollapsed && (
        <div className="border-border border-t p-4">
          <div className="bg-secondary border-border rounded-xl border p-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <Sparkles className="text-brand h-3.5 w-3.5" />
                {tier === "FREE" ? "Sandbox Evaluator Pass" : "AI Credits"}
              </span>
              <span className="font-mono text-[11px] tabular-nums">
                {creditsUsed}/{monthlyCredits}
              </span>
            </div>
            {tier === "FREE" && (
              <p className="text-muted-foreground mt-1 text-[10px]">
                24h auto-replenish • Resettable
              </p>
            )}
            <div className="bg-background mt-2 h-1.5 w-full overflow-hidden rounded-full">
              <div
                className="bg-brand h-full rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <Link
              href="/settings"
              onClick={onNavigate}
              className="text-muted-foreground hover:text-foreground mt-2 block text-[11px] underline underline-offset-2"
            >
              Manage plan &amp; usage
            </Link>
          </div>
        </div>
      )}
    </aside>
  );
}
