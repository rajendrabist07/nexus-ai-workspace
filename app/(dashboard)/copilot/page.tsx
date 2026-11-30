import { notFound } from "next/navigation";

import { CopilotClient } from "@/components/copilot/copilot-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma, type AiMessage } from "@/lib/db";

export default async function CopilotPage({
  searchParams,
}: {
  searchParams: Promise<{ thread?: string }>;
}) {
  const context = await getWorkspaceContext();
  if (!context) notFound();
  const workspace = context.workspace;
  const user = context.membership.userId;

  const [{ thread: activeThreadId }, threads] = await Promise.all([
    searchParams,
    prisma.aiThread.findMany({
      where: { workspaceId: workspace.id, createdBy: user, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
  ]);

  let initialMessages: Array<{
    id: string;
    role: "USER" | "ASSISTANT";
    content: string;
    createdAt: string;
  }> = [];
  if (activeThreadId) {
    const thread = await prisma.aiThread.findFirst({
      where: { id: activeThreadId, workspaceId: workspace.id, createdBy: user },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (thread) {
      initialMessages = thread.messages.map((m: AiMessage) => ({
        id: m.id,
        role: m.role as "USER" | "ASSISTANT",
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      }));
    }
  }

  return (
    <CopilotClient
      key={activeThreadId ?? "new"}
      workspaceId={workspace.id}
      threads={threads.map((t) => ({
        id: t.id,
        title: t.title,
        model: t.model,
        updatedAt: t.updatedAt.toISOString(),
      }))}
      activeThreadId={activeThreadId ?? null}
      initialMessages={initialMessages}
    />
  );
}
