export interface NavItem {
  title: string;
  href: string;
  icon:
    | "overview"
    | "workspace"
    | "copilot"
    | "docs"
    | "tasks"
    | "workflows"
    | "settings";
  badge?: string;
}

export const dashboardNav: NavItem[] = [
  {
    title: "Overview",
    href: "/",
    icon: "overview",
  },
  {
    title: "Workspaces",
    href: "/workspace",
    icon: "workspace",
  },
  {
    title: "AI Copilot",
    href: "/copilot",
    icon: "copilot",
    badge: "RAG",
  },
  {
    title: "Smart Docs",
    href: "/documents",
    icon: "docs",
  },
  {
    title: "Task Board",
    href: "/tasks",
    icon: "tasks",
  },
  {
    title: "Workflow Studio",
    href: "/workflows",
    icon: "workflows",
  },
  {
    title: "Team & Billing",
    href: "/settings",
    icon: "settings",
  },
];

export const marketingNav = [
  { title: "Features", href: "/marketing#features" },
  { title: "Playground", href: "/marketing#playground" },
  { title: "Pricing", href: "/marketing#pricing" },
  { title: "FAQ", href: "/marketing#faq" },
] as const;
