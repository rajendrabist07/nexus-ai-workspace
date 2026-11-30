/**
 * Navigation configuration for the dashboard sidebar and command palette.
 * Groups map to sidebar sections; items carry an icon name resolved by the
 * sidebar component against `lucide-react`.
 */

import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  MessagesSquare,
  FileText,
  ListChecks,
  FolderKanban,
  Workflow,
  Users,
  CreditCard,
  Settings,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const dashboardNavigation: NavGroup[] = [
  {
    label: "Work",
    items: [
      {
        title: "Overview",
        href: "/",
        icon: LayoutDashboard,
        description: "Workspace analytics and activity",
      },
      {
        title: "AI Copilot",
        href: "/copilot",
        icon: MessagesSquare,
        description: "Context-aware, grounded AI chat",
      },
      {
        title: "Smart Docs",
        href: "/documents",
        icon: FileText,
        description: "Hierarchical knowledge base",
      },
      {
        title: "Task Board",
        href: "/tasks",
        icon: ListChecks,
        description: "Kanban project & task orchestration",
      },
      {
        title: "Projects",
        href: "/projects",
        icon: FolderKanban,
        description: "Plan and track initiatives",
      },
      {
        title: "Workflow Studio",
        href: "/workflows",
        icon: Workflow,
        description: "Reusable prompt automations",
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      {
        title: "Team",
        href: "/team",
        icon: Users,
        description: "Members, roles and invitations",
      },
      {
        title: "Billing",
        href: "/billing",
        icon: CreditCard,
        description: "Plans, credits and usage",
      },
      {
        title: "Settings",
        href: "/settings",
        icon: Settings,
        description: "Workspace preferences",
      },
    ],
  },
];

/** Flat list of every dashboard route, used by the command palette & guards. */
export const allDashboardRoutes: NavItem[] = dashboardNavigation.flatMap(
  (group) => group.items,
);
