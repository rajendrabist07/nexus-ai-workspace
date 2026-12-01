import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  FileText,
  Sparkles,
  Users,
  Workflow,
} from "lucide-react";
import StatCard from "@/components/dashboard/stat-card";
import { getCurrentUser } from "@/lib/auth-session";
import {
  getWorkspaceOverview,
  getWorkspacesByUserId,
} from "@/services/workspace.service";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const workspaces = user ? await getWorkspacesByUserId(user.id) : [];
  const activeWorkspace = workspaces[0];
  const overview = activeWorkspace
    ? await getWorkspaceOverview(activeWorkspace.id)
    : null;

  const creditsUsed = overview?.subscription?.creditsUsed ?? 0;
  const monthlyCredits = overview?.subscription?.monthlyCredits ?? 250;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {activeWorkspace ? activeWorkspace.name : "Workspace Overview"}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Unified command center for docs, autonomous tasks, and AI workflows.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/copilot"
            className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90"
          >
            <Bot className="h-4 w-4" />
            <span>Open AI Copilot</span>
          </Link>
          <Link
            href="/workspace"
            className="border-border bg-card hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition"
          >
            <span>Manage Workspaces</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Tasks Completed"
          value={`${overview?.completedTaskCount ?? 0} / ${overview?.taskCount ?? 0}`}
          subtitle="Across active workspace sprints"
          icon={<CheckCircle2 className="h-4 w-4" />}
          trend={
            overview && overview.taskCount > 0
              ? `${Math.round((overview.completedTaskCount / overview.taskCount) * 100)}% done`
              : "Ready"
          }
        />
        <StatCard
          title="Smart Docs"
          value={overview?.docCount ?? 0}
          subtitle="Indexed for Copilot RAG citations"
          icon={<FileText className="h-4 w-4" />}
        />
        <StatCard
          title="AI Credits Used"
          value={`${creditsUsed} / ${monthlyCredits}`}
          subtitle={`${overview?.subscription?.tier ?? "FREE"} tier allocation`}
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          title="Team Members"
          value={overview?.memberCount ?? 1}
          subtitle={`${overview?.workflowCount ?? 0} saved workflows`}
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="bg-card border-border rounded-xl border p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Quick Orchestration</h2>
            <span className="text-muted-foreground text-xs">
              Press Cmd+K anywhere
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                title: "Ask AI Copilot",
                desc: "Query workspace docs and tasks with grounded citations.",
                href: "/copilot",
                icon: Bot,
              },
              {
                title: "Draft Smart Doc",
                desc: "Write specs and rewrite, summarize, or translate inline.",
                href: "/documents",
                icon: FileText,
              },
              {
                title: "Break Down Goal",
                desc: "Turn a high-level objective into prioritized Kanban tasks.",
                href: "/tasks",
                icon: CheckCircle2,
              },
              {
                title: "Run Workflow Chain",
                desc: "Execute multi-step prompt templates across your team.",
                href: "/workflows",
                icon: Workflow,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="border-border bg-secondary/40 hover:border-indigo-500/40 hover:bg-secondary/70 rounded-xl border p-4 transition"
                >
                  <Icon className="h-5 w-5 text-indigo-400" />
                  <h3 className="mt-3 text-sm font-semibold">{card.title}</h3>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {card.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="bg-card border-border rounded-xl border p-6">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-semibold">Recent Activity</h2>
          </div>

          {!overview || overview.recentActivity.length === 0 ? (
            <p className="text-muted-foreground text-xs leading-relaxed">
              No workspace events recorded yet. Create a document, orchestrate a
              task, or run an AI workflow to populate your audit stream.
            </p>
          ) : (
            <ul className="space-y-3">
              {overview.recentActivity.map((log) => (
                <li
                  key={log.id}
                  className="border-border border-b pb-2.5 text-xs last:border-b-0 last:pb-0"
                >
                  <p className="font-medium">{log.action.replace(/_/g, " ")}</p>
                  <p className="text-muted-foreground mt-0.5">
                    {log.user?.name ?? log.user?.email ?? "System"} •{" "}
                    {new Date(log.createdAt).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
