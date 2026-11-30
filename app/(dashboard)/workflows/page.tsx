import { notFound } from "next/navigation";

import { WorkflowsClient } from "@/components/workflows/workflows-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";

interface Step {
  name: string;
  prompt: string;
  type: string;
}

function coerceSteps(steps: unknown): Step[] {
  if (Array.isArray(steps)) {
    return steps.map((s) => ({
      name: String(s?.name ?? "Step"),
      prompt: String(s?.prompt ?? ""),
      type: String(s?.type ?? "prompt"),
    }));
  }
  return [];
}

export default async function WorkflowsPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const workflows = await prisma.aiWorkflow.findMany({
    where: { workspaceId: context.workspace.id },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <WorkflowsClient
      workspaceId={context.workspace.id}
      workflows={workflows.map((w) => ({
        id: w.id,
        name: w.name,
        description: w.description,
        steps: coerceSteps(w.steps),
        isShared: w.isShared,
        lastRunAt: w.lastRunAt?.toISOString() ?? null,
        updatedAt: w.updatedAt.toISOString(),
      }))}
    />
  );
}
