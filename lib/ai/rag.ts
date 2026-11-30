import { prisma } from "@/lib/db";

/**
 * Retrieval-augmented context gathering.
 *
 * Given a set of @-mentioned workspace references (documents, tasks,
 * projects, members), fetch their content and assemble a single context block
 * that is injected into the chat system prompt. This is the RAG-ready
 * foundation: the same resolver can be extended to keyword/vector search.
 */

export type ReferenceType = "document" | "task" | "project" | "member";

export interface Reference {
  type: ReferenceType;
  id: string;
  title?: string;
}

function stringifyContent(content: unknown): string {
  if (content == null) return "";
  if (typeof content === "string") return content;
  try {
    return JSON.stringify(content, null, 2);
  } catch {
    return String(content);
  }
}

/** Fetch and assemble context for a list of references. */
export async function gatherContext(
  workspaceId: string,
  references: Reference[],
): Promise<string> {
  if (references.length === 0) return "";

  const blocks: string[] = [];

  const docRefs = references.filter((r) => r.type === "document");
  const taskRefs = references.filter((r) => r.type === "task");
  const projectRefs = references.filter((r) => r.type === "project");
  const memberRefs = references.filter((r) => r.type === "member");

  if (docRefs.length > 0) {
    const docs = await prisma.document.findMany({
      where: { id: { in: docRefs.map((r) => r.id) }, workspaceId },
      select: { id: true, title: true, content: true },
    });
    for (const doc of docs) {
      blocks.push(
        `## Document: ${doc.title}\n${stringifyContent(doc.content).slice(0, 4000)}`,
      );
    }
  }

  if (taskRefs.length > 0) {
    const tasks = await prisma.task.findMany({
      where: { id: { in: taskRefs.map((r) => r.id) }, workspaceId },
      select: { id: true, title: true, description: true, status: true, priority: true },
    });
    for (const task of tasks) {
      blocks.push(
        `## Task: ${task.title} [${task.status}/${task.priority}]\n${task.description ?? "(no description)"}`,
      );
    }
  }

  if (projectRefs.length > 0) {
    const projects = await prisma.project.findMany({
      where: { id: { in: projectRefs.map((r) => r.id) }, workspaceId },
      select: { id: true, name: true, description: true, status: true },
    });
    for (const project of projects) {
      blocks.push(
        `## Project: ${project.name} [${project.status}]\n${project.description ?? "(no description)"}`,
      );
    }
  }

  if (memberRefs.length > 0) {
    const members = await prisma.user.findMany({
      where: { id: { in: memberRefs.map((r) => r.id) } },
      select: { id: true, name: true, email: true },
    });
    for (const member of members) {
      blocks.push(`## Member: ${member.name ?? "(unnamed)"} <${member.email}>`);
    }
  }

  return blocks.join("\n\n");
}

/**
 * Lightweight keyword search across workspace documents and tasks. Used by
 * the command palette and as a fallback when no explicit references are given.
 */
export async function searchWorkspace(
  workspaceId: string,
  query: string,
  limit = 8,
): Promise<
  Array<
    | { type: "document"; id: string; title: string; snippet: string }
    | { type: "task"; id: string; title: string; snippet: string }
    | { type: "project"; id: string; title: string; snippet: string }
  >
> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: Array<
    | { type: "document"; id: string; title: string; snippet: string }
    | { type: "task"; id: string; title: string; snippet: string }
    | { type: "project"; id: string; title: string; snippet: string }
  > = [];

  const [docs, tasks, projects] = await Promise.all([
    prisma.document.findMany({
      where: { workspaceId, title: { contains: q } },
      select: { id: true, title: true, content: true },
      take: limit,
    }),
    prisma.task.findMany({
      where: { workspaceId, OR: [{ title: { contains: q } }, { description: { contains: q } }] },
      select: { id: true, title: true, description: true },
      take: limit,
    }),
    prisma.project.findMany({
      where: { workspaceId, OR: [{ name: { contains: q } }, { description: { contains: q } }] },
      select: { id: true, name: true, description: true },
      take: limit,
    }),
  ]);

  for (const doc of docs) {
    results.push({
      type: "document",
      id: doc.id,
      title: doc.title,
      snippet: stringifyContent(doc.content).slice(0, 160),
    });
  }
  for (const task of tasks) {
    results.push({
      type: "task",
      id: task.id,
      title: task.title,
      snippet: task.description ?? "",
    });
  }
  for (const project of projects) {
    results.push({
      type: "project",
      id: project.id,
      title: project.name,
      snippet: project.description ?? "",
    });
  }

  return results.slice(0, limit);
}
