import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ArrowLeft,
  ListChecks,
  Calendar,
  User as UserIcon,
} from "lucide-react";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";
import { formatDate, initials, avatarGradient } from "@/lib/utils";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const context = await getWorkspaceContext();
  if (!context) notFound();
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, workspaceId: context.workspace.id },
    include: {
      tasks: {
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        include: { assignee: { select: { id: true, name: true, image: true } } },
      },
    },
  });
  if (!project) notFound();

  const byStatus = project.tasks.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <Link href="/projects" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        All projects
      </Link>

      <div className="flex items-center gap-3">
        <div
          className="size-10 rounded-lg"
          style={{ backgroundColor: project.color }}
        />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
          <p className="text-muted-foreground">
            {project.description || "No description provided."}
          </p>
        </div>
        <Badge variant="secondary" className="ml-auto">
          {project.status}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(byStatus).map(([status, count]) => (
          <Badge key={status} variant="muted" className="gap-1">
            <ListChecks className="size-3" />
            {status}: {count}
          </Badge>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tasks ({project.tasks.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {project.tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ListChecks className="size-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                No tasks yet. Head to the{" "}
                <Link href="/tasks" className="font-medium text-primary hover:underline">
                  Task Board
                </Link>{" "}
                to add tasks.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {project.tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-3 py-3">
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ${avatarGradient(
                      task.assignee?.name ?? task.id,
                    )}`}
                  >
                    {task.assignee ? initials(task.assignee.name) : "—"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{task.title}</p>
                    {task.description && (
                      <p className="truncate text-xs text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                  </div>
                  <Badge variant="muted">{task.priority}</Badge>
                  <Badge variant="secondary">{task.status}</Badge>
                  {task.dueDate && (
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
                      <Calendar className="size-3" />
                      {formatDate(task.dueDate)}
                    </span>
                  )}
                  {!task.assignee && <UserIcon className="size-4 text-muted-foreground" />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
