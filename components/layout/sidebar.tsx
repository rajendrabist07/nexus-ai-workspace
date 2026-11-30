"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { dashboardNavigation } from "@/config/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Plus, Check, LayoutDashboard } from "lucide-react";
import { switchWorkspace, createWorkspace } from "@/app/actions/workspace";
import { toast } from "sonner";
import { initials, avatarGradient, uniqueSlug } from "@/lib/utils";
import { ROLE_LABELS, type WorkspaceRole } from "@/constants/roles";
import type { Workspace } from "@/lib/db";

interface SidebarProps {
  workspace: Workspace | null;
  role: WorkspaceRole | null;
  workspaces: Array<{
    id: string;
    name: string;
    slug: string;
    role: WorkspaceRole;
  }>;
  user: {
    id: string;
    name: string | null | undefined;
    email: string;
    image: string | null | undefined;
  };
}

export default function Sidebar({
  workspace,
  role,
  workspaces,
  user,
}: SidebarProps) {
  const pathname = usePathname();
  const [creating, setCreating] = React.useState(false);
  const [name, setName] = React.useState("");

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const handleSwitch = async (id: string) => {
    try {
      await switchWorkspace(id);
      toast.success("Workspace switched.");
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch.");
    }
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Enter a workspace name (at least 2 characters).");
      return;
    }
    setCreating(true);
    try {
      const result = await createWorkspace({ name: trimmed, slug: uniqueSlug(trimmed) });
      toast.success("Workspace created.");
      await switchWorkspace(result.id);
      window.location.href = "/";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create workspace.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r bg-zinc-950 text-zinc-100">
      <div className="flex items-center gap-2 border-b border-zinc-800 p-5">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <LayoutDashboard className="size-4" />
        </div>
        <div className="leading-tight">
          <h2 className="text-base font-semibold">Nexus AI</h2>
          <p className="text-xs text-zinc-400">Workspace</p>
        </div>
      </div>

      {/* Workspace switcher */}
      <div className="p-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm transition-colors hover:bg-zinc-800 data-[open]:bg-zinc-800"
              />
            }
          >
            <span className="flex items-center gap-2 truncate">
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-br text-xs font-semibold text-white ${
                  avatarGradient(workspace?.name ?? "N")
                }`}
              >
                {initials(workspace?.name ?? "N")}
              </span>
              <span className="truncate">{workspace?.name ?? "Select workspace"}</span>
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-50" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <DropdownMenuLabel>Your workspaces</DropdownMenuLabel>
            {workspaces.map((w) => (
              <DropdownMenuItem
                key={w.id}
                onClick={() => handleSwitch(w.id)}
                className="justify-between"
              >
                <span className="truncate">{w.name}</span>
                {w.id === workspace?.id && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setCreating((v) => !v)}>
              <Plus className="size-4" />
              New workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {creating && (
          <div className="mt-2 space-y-2 rounded-lg border border-zinc-800 bg-zinc-900 p-3">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Workspace name"
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm outline-none focus:border-primary"
            />
            <Button
              size="sm"
              onClick={handleCreate}
              disabled={creating}
              className="w-full"
            >
              {creating ? "Creating…" : "Create"}
            </Button>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {dashboardNavigation.map((group) => (
          <div key={group.label} className="mb-3">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {group.label}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    active
                      ? "bg-zinc-800 font-medium text-white"
                      : "text-zinc-300 hover:bg-zinc-800/60 hover:text-white"
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.title}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer: role + user */}
      <div className="border-t border-zinc-800 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div
            className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-semibold text-white ${avatarGradient(
              user.email,
            )}`}
          >
            {initials(user.name ?? user.email)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium">
              {user.name ?? user.email}
            </p>
            <p className="truncate text-xs text-zinc-400">
              {role ? ROLE_LABELS[role] : "Member"}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
