import { notFound } from "next/navigation";

import { ProjectsClient } from "@/components/projects/projects-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";

export default async function ProjectsPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const projects = await prisma.project.findMany({
    where: { workspaceId: context.workspace.id },
    include: { _count: { select: { tasks: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <ProjectsClient
      workspaceId={context.workspace.id}
      projects={projects.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        color: p.color,
        status: p.status,
        taskCount: p._count.tasks,
        updatedAt: p.updatedAt.toISOString(),
      }))}
    />
  );
}
