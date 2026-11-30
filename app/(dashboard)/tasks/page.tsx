import { notFound } from "next/navigation";

import { TaskBoardClient } from "@/components/tasks/task-board";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";

export default async function TasksPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const [tasks, projects] = await Promise.all([
    prisma.task.findMany({
      where: { workspaceId: context.workspace.id },
      include: { assignee: { select: { id: true, name: true } } },
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    }),
    prisma.project.findMany({
      where: { workspaceId: context.workspace.id },
      select: { id: true, name: true, color: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <TaskBoardClient
      workspaceId={context.workspace.id}
      tasks={tasks.map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate?.toISOString() ?? null,
        assigneeId: t.assigneeId,
        assigneeName: t.assignee?.name ?? null,
        aiGenerated: t.aiGenerated,
        projectId: t.projectId,
      }))}
      projects={projects}
    />
  );
}
