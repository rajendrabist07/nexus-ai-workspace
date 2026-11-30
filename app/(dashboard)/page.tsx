import Link from "next/link";

import StatCard from "@/components/dashboard/stat-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FolderKanban,
  ListChecks,
  FileText,
  Users,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { getRecentActivity } from "@/lib/workspace/activity";
import { getCreditBalance, getUsageStats } from "@/lib/ai/usage";
import { getAiProviderLabel } from "@/config/api";
import { formatCompact, formatRelativeTime, initials, avatarGradient } from "@/lib/utils";

export default async function DashboardPage() {
  const context = await getWorkspaceContext();

  if (!context) {
    return (
      <div className="mx-auto max-w-2xl py-20 text-center">
        <h1 className="text-3xl font-bold">Welcome to Nexus</h1>
        <p className="mt-3 text-muted-foreground">
          Create your first workspace to start organizing documents, tasks and AI.
        </p>
        <div className="mt-6">
          <Link href="/settings">
            <Button>Create a workspace</Button>
          </Link>
        </div>
      </div>
    );
  }

  const { workspace, role } = context;

  const [projects, openTasks, documents, members, activity, credits, usage] =
    await Promise.all([
      prisma.project.count({ where: { workspaceId: workspace.id } }),
      prisma.task.count({
        where: { workspaceId: workspace.id, status: { notIn: ["DONE", "ARCHIVED"] } },
      }),
      prisma.document.count({ where: { workspaceId: workspace.id } }),
      prisma.workspaceMember.count({
        where: { workspaceId: workspace.id, status: "ACTIVE" },
      }),
      getRecentActivity(workspace.id, 10),
      getCreditBalance(workspace.id),
      getUsageStats(workspace.id, 14),
    ]);

  const actions: Record<string, string> = {
    "workspace.created": "Created workspace",
    "document.created": "Created a document",
    "document.updated": "Updated a document",
    "task.created": "Created a task",
    "task.moved": "Moved a task",
    "project.created": "Created a project",
    "member.joined": "Member joined",
    "member.invited": "Invited a member",
    "ai.message": "Used the AI copilot",
    "workflow.run": "Ran a workflow",
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back 👋
          </h1>
          <p className="text-muted-foreground">
            Here&apos;s what&apos;s happening in{" "}
            <span className="font-medium text-foreground">{workspace.name}</span>.
          </p>
        </div>
        <Badge variant="secondary" className="gap-1">
          <Sparkles className="size-3" />
          {getAiProviderLabel()}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Projects"
          value={projects}
          icon={FolderKanban}
          hint="Active initiatives"
        />
        <StatCard
          title="Open tasks"
          value={openTasks}
          icon={ListChecks}
          hint="Across all projects"
        />
        <StatCard
          title="Documents"
          value={documents}
          icon={FileText}
          hint="Knowledge base"
        />
        <StatCard
          title="Members"
          value={members}
          icon={Users}
          hint={`You are ${role}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Activity feed */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest changes across the workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            {activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No activity yet. Create a document or task to get started.
              </p>
            ) : (
              <ul className="divide-y">
                {activity.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 py-3">
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ${avatarGradient(
                        entry.actor?.name ?? entry.id,
                      )}`}
                    >
                      {entry.actor
                        ? initials(entry.actor.name)
                        : "N"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        {entry.actor?.name ?? "System"} ·{" "}
                        {actions[entry.action] ?? entry.action}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatRelativeTime(entry.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Credits & usage */}
        <Card>
          <CardHeader>
            <CardTitle>AI credits</CardTitle>
            <CardDescription>
              {formatCompact(credits.balance)} of {formatCompact(credits.usedThisMonth + credits.balance)} remaining
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>{credits.plan} plan</span>
                <span>{formatRelativeTime(credits.resetsAt)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min(
                      100,
                      (credits.balance /
                        (credits.usedThisMonth + credits.balance || 1)) *
                        100,
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tokens (14d)</span>
                <span className="font-medium">
                  {formatCompact(usage.totalTokens)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Credits used</span>
                <span className="font-medium">
                  {formatCompact(usage.totalCredits)}
                </span>
              </div>
              {usage.topModels[0] && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Top model</span>
                  <span className="font-medium">{usage.topModels[0].model}</span>
                </div>
              )}
            </div>

            <Link href="/billing">
              <Button variant="outline" className="w-full">
                Manage plan <ArrowUpRight className="size-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/copilot", label: "AI Copilot", desc: "Grounded chat" },
          { href: "/documents", label: "Smart Docs", desc: "Knowledge base" },
          { href: "/tasks", label: "Task Board", desc: "Kanban" },
          { href: "/projects", label: "Projects", desc: "Plan work" },
        ].map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="transition-shadow hover:shadow-md">
              <CardContent className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
                <ArrowUpRight className="size-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
