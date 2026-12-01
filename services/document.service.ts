import crypto from "crypto";
import { prisma } from "@/lib/prisma/client";
import { logger } from "@/lib/logger";
import type {
  CreateDocumentInput,
  UpdateDocumentInput,
} from "@/lib/validations/document";

export async function getDocumentsByWorkspace(workspaceId: string) {
  try {
    return await prisma.document.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      include: {
        author: { select: { name: true, email: true } },
      },
    });
  } catch (error) {
    logger.warn("Failed to fetch documents", "document.service", {
      error: String(error),
    });
    return [];
  }
}

export async function createDocument(
  authorId: string,
  input: CreateDocumentInput,
) {
  const doc = await prisma.document.create({
    data: {
      workspaceId: input.workspaceId,
      authorId,
      title: input.title,
      content: input.content,
      parentId: input.parentId ?? null,
    },
  });

  await prisma.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      userId: authorId,
      action: "DOCUMENT_CREATED",
      entityType: "Document",
      entityId: doc.id,
      metadata: JSON.stringify({ title: doc.title }),
    },
  });

  return doc;
}

export async function updateDocument(
  userId: string,
  input: UpdateDocumentInput,
) {
  const existing = await prisma.document.findFirst({
    where: { id: input.id, workspaceId: input.workspaceId },
  });
  if (!existing) {
    throw new Error("Document not found");
  }

  const publicSlug =
    input.isPublic === true && !existing.publicSlug
      ? crypto.randomBytes(6).toString("hex")
      : existing.publicSlug;

  const updated = await prisma.document.update({
    where: { id: existing.id },
    data: {
      title: input.title ?? existing.title,
      content: input.content ?? existing.content,
      isPublic: input.isPublic ?? existing.isPublic,
      publicSlug,
      version: { increment: 1 },
    },
  });

  await prisma.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      userId,
      action: "DOCUMENT_UPDATED",
      entityType: "Document",
      entityId: updated.id,
      metadata: JSON.stringify({ version: updated.version }),
    },
  });

  return updated;
}

export async function deleteDocument(
  workspaceId: string,
  documentId: string,
) {
  return prisma.document.deleteMany({
    where: { id: documentId, workspaceId },
  });
}
