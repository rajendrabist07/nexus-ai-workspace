"use server";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import { collectCompletion } from "@/lib/ai";
import { TASK_BREAKDOWN_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { consumeCredits } from "@/lib/ai/usage";
import { MESSAGES } from "@/constants/messages";
import {
  aiBreakdownSchema,
  type AiBreakdownInput,
} from "@/lib/validations/ai";

/**
 * AI server actions that produce persistent workspace artifacts.
 *
 * `createTaskBreakdown` runs the task-breakdown model, parses the structured
 * output, and creates real Task rows in the target project — charging credits
 * for the completion so usage is metered exactly like any other AI call.
 */

/** Parse a markdown task-breakdown into individual subtask titles. */
function parseBreakdown(text: string, limit: number): string[] {
  const items: string[] = [];
  const lines = text.split(/\r?\n/);

  for (const line of lines) {
    // Match: "1. Title", "1) Title", "- Title", "* Title", "- [ ] Title".
    const match = line.match(/^\s*(?:\d+[.)]|[-*])\s*(?:\[[ x]\]\s*)?(.+)$/);
    if (!match) continue;

    let title = match[1]!.replace(/\*\*/g, "").replace(/`/g, "").trim();
    // Drop trailing parenthetical metadata like "(complexity: low, ~1d)".
    title = title.split(/\s*\(/)[0]!.trim();
    if (!title || title.length < 2) continue;
    items.push(title.slice(0, 140));
    if (items.length >= limit) break;
  }

  // Fallback: if no structured items were found, split on blank lines.
  if (items.length === 0) {
    for (const block of text.split(/\n\s*\n/)) {
      const title = block.replace(/[#*`>]/g, "").trim();
      if (title.length >= 2) {
        items.push(title.slice(0, 140));
        if (items.length >= limit) break;
      }
    }
  }

  return items.slice(0, limit);
}

/** Break a goal into AI-generated tasks in a project. Requires `task:write`. */
export async function createTaskBreakdown(
  workspaceId: string,
  input: AiBreakdownInput,
): Promise<{ created: number; tasks: Array<{ id: string; title: string }> }> {
  const session = await requireSession();
  const userId = session.user.id;
  await requirePermission(workspaceId, userId, "task:write");

  const parsed = aiBreakdownSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid breakdown input.", parsed.error.issues);
  }
  const { goal, projectId, count } = parsed.data;

  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });
  if (!project) throw AppError.notFound(MESSAGES.project.notFound);

  const { text, usage } = await collectCompletion({
    system: TASK_BREAKDOWN_SYSTEM_PROMPT,
    messages: [{ role: "user", content: goal }],
  });

  // Meter the completion against the workspace credit pool.
  await consumeCredits(workspaceId, userId, usage.tokens, "AI_CHAT", usage.model);

  const titles = parseBreakdown(text, count);
  if (titles.length === 0) {
    throw AppError.validation("The AI did not return any actionable subtasks.");
  }

  const created = await prisma.$transaction(
    titles.map((title, index) =>
      prisma.task.create({
        data: {
          workspaceId,
          projectId,
          title,
          status: "TODO",
          priority: "MEDIUM",
          aiGenerated: true,
          order: index,
          createdBy: userId,
        },
        select: { id: true, title: true },
      }),
    ),
  );

  await recordActivity({
    workspaceId,
    actorId: userId,
    action: "task.created",
    targetType: "task",
    metadata: { count: created.length, aiGenerated: true },
  });

  return { created: created.length, tasks: created };
}
