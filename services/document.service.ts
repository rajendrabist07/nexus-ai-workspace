import crypto from "crypto";
import { prisma } from "@/lib/prisma/client";
import { logger } from "@/lib/logger";
import { AppError } from "@/lib/errors";
import { requireWorkspaceRole } from "@/services/authz.service";
import {
  withPublicDocContext,
  withWorkspaceContext,
} from "@/lib/prisma/tenant-dal";
import {
  inferDocumentTitle,
  shouldAutoInferTitle,
} from "@/lib/document-utils";
import type {
  CreateDocumentInput,
  SaveDocumentArtifactInput,
  UpdateDocumentInput,
} from "@/lib/validations/document";

export async function getDocumentsByWorkspace(
  workspaceId: string,
  userId?: string,
) {
  try {
    if (userId) {
      return await withWorkspaceContext(
        { userId, workspaceId, minRole: "VIEWER" },
        (tx) =>
          tx.document.findMany({
            where: { workspaceId, deletedAt: null },
            orderBy: { updatedAt: "desc" },
            include: {
              author: { select: { name: true, email: true } },
            },
          }),
      );
    }
    return await prisma.document.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      include: {
        author: { select: { name: true, email: true } },
      },
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.warn("Failed to fetch documents", "document.service", {
      error: String(error),
    });
    return [];
  }
}

export async function getPublicDocumentBySlug(slug: string) {
  return withPublicDocContext(slug, (tx) =>
    tx.document.findFirst({
      where: { publicSlug: slug, isPublic: true, deletedAt: null },
      include: {
        author: { select: { name: true } },
        workspace: { select: { name: true } },
      },
    }),
  );
}

export async function createDocument(
  authorId: string,
  input: CreateDocumentInput,
) {
  await requireWorkspaceRole(authorId, input.workspaceId, "MEMBER");

  const doc = await prisma.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: {
        workspaceId: input.workspaceId,
        authorId,
        title: input.title,
        content: input.content,
        parentId: input.parentId ?? null,
      },
    });

    await tx.documentVersion.create({
      data: {
        documentId: created.id,
        version: created.version,
        title: created.title,
        content: created.content,
        authorId,
      },
    });

    await tx.activityLog.create({
      data: {
        workspaceId: input.workspaceId,
        userId: authorId,
        action: "DOCUMENT_CREATED",
        entityType: "Document",
        entityId: created.id,
        metadata: JSON.stringify({ title: created.title }),
      },
    });

    return created;
  });

  return doc;
}

export async function updateDocument(
  userId: string,
  input: UpdateDocumentInput,
) {
  await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");

  const existing = await prisma.document.findFirst({
    where: { id: input.id, workspaceId: input.workspaceId, deletedAt: null },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", 404, "Document not found");
  }

  if (
    input.expectedVersion !== undefined &&
    existing.version !== input.expectedVersion
  ) {
    throw new AppError(
      "CONFLICT",
      409,
      "Document was modified in another session. Reload to see the latest version.",
    );
  }

  const nextContent = input.content ?? existing.content;
  const candidateTitle = input.title ?? existing.title;
  const inferredTitle = shouldAutoInferTitle(candidateTitle, nextContent)
    ? inferDocumentTitle(nextContent)
    : null;
  const resolvedTitle = inferredTitle ?? candidateTitle;

  const publicSlug =
    input.isPublic === true && !existing.publicSlug
      ? crypto.randomBytes(6).toString("hex")
      : existing.publicSlug;

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.document.updateMany({
      where: {
        id: input.id,
        workspaceId: input.workspaceId,
        deletedAt: null,
        ...(input.expectedVersion !== undefined
          ? { version: input.expectedVersion }
          : {}),
      },
      data: {
        title: resolvedTitle,
        content: nextContent,
        isPublic: input.isPublic ?? existing.isPublic,
        publicSlug,
        version: { increment: 1 },
      },
    });

    if (result.count !== 1) {
      throw new AppError(
        "CONFLICT",
        409,
        "Document was modified in another session. Reload to see the latest version.",
      );
    }

    const nextDoc = await tx.document.findFirst({
      where: { id: input.id, workspaceId: input.workspaceId, deletedAt: null },
    });
    if (!nextDoc) {
      throw new AppError("NOT_FOUND", 404, "Document not found");
    }

    await tx.documentVersion.create({
      data: {
        documentId: nextDoc.id,
        version: nextDoc.version,
        title: nextDoc.title,
        content: nextDoc.content,
        authorId: userId,
      },
    });

    await tx.activityLog.create({
      data: {
        workspaceId: input.workspaceId,
        userId,
        action: "DOCUMENT_UPDATED",
        entityType: "Document",
        entityId: nextDoc.id,
        metadata: JSON.stringify({ version: nextDoc.version }),
      },
    });

    return nextDoc;
  });

  return updated;
}

export async function getDocumentVersions(
  workspaceId: string,
  documentId: string,
  userId: string,
) {
  await requireWorkspaceRole(userId, workspaceId, "VIEWER");
  const doc = await prisma.document.findFirst({
    where: { id: documentId, workspaceId, deletedAt: null },
    select: { id: true },
  });
  if (!doc) {
    throw new AppError("NOT_FOUND", 404, "Document not found");
  }

  return prisma.documentVersion.findMany({
    where: { documentId: doc.id },
    orderBy: { version: "desc" },
    take: 25,
  });
}

export async function restoreDocumentVersion(
  workspaceId: string,
  documentId: string,
  versionId: string,
  userId: string,
) {
  await requireWorkspaceRole(userId, workspaceId, "MEMBER");

  const doc = await prisma.document.findFirst({
    where: { id: documentId, workspaceId, deletedAt: null },
  });
  if (!doc) {
    throw new AppError("NOT_FOUND", 404, "Document not found");
  }

  const snapshot = await prisma.documentVersion.findFirst({
    where: { id: versionId, documentId: doc.id },
  });
  if (!snapshot) {
    throw new AppError("NOT_FOUND", 404, "Document version not found");
  }

  return updateDocument(userId, {
    id: doc.id,
    workspaceId,
    title: snapshot.title,
    content: snapshot.content,
  });
}

export async function deleteDocument(
  workspaceId: string,
  documentId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "MEMBER");
  }
  const res = await prisma.document.updateMany({
    where: { id: documentId, workspaceId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  if (res.count === 0) {
    throw new AppError("NOT_FOUND", 404, "Document not found");
  }
  return res;
}

export async function saveDocumentArtifact(
  userId: string,
  input: SaveDocumentArtifactInput,
) {
  return withWorkspaceContext(
    { userId, workspaceId: input.workspaceId, permission: "ai:execute" },
    async (tx) => {
      const doc = await tx.document.findFirst({
        where: {
          id: input.documentId,
          workspaceId: input.workspaceId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!doc) {
        throw new AppError("NOT_FOUND", 404, "Document not found");
      }

      return tx.documentArtifact.create({
        data: {
          workspaceId: input.workspaceId,
          documentId: doc.id,
          kind: input.kind,
          targetLanguage: input.targetLanguage ?? null,
          content: input.content,
          model: input.model,
          createdById: userId,
        },
      });
    },
  );
}

export async function getDocumentArtifacts(
  workspaceId: string,
  documentId: string,
  userId: string,
) {
  return withWorkspaceContext(
    { userId, workspaceId, permission: "content:read" },
    (tx) =>
      tx.documentArtifact.findMany({
        where: { workspaceId, documentId },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
  );
}
