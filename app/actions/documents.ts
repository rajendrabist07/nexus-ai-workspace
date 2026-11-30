"use server";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import { uniqueSlug } from "@/lib/utils";
import { MESSAGES } from "@/constants/messages";
import {
  createDocumentSchema,
  updateDocumentContentSchema,
  updateDocumentSchema,
  shareDocumentSchema,
  type CreateDocumentInput,
  type UpdateDocumentInput,
  type UpdateDocumentContentInput,
  type ShareDocumentInput,
} from "@/lib/validations/document";

/**
 * Document server actions: hierarchical knowledge-base mutations with
 * versioning, permission checks, and activity logging.
 */

const DOCUMENT_SELECT = {
  id: true,
  workspaceId: true,
  parentId: true,
  title: true,
  slug: true,
  content: true,
  contentFormat: true,
  isPublic: true,
  sharingSlug: true,
  tags: true,
  version: true,
  createdBy: true,
  updatedBy: true,
  createdAt: true,
  updatedAt: true,
} as const;

type DocumentResult = {
  id: string;
  workspaceId: string;
  parentId: string | null;
  title: string;
  slug: string | null;
  content: unknown;
  contentFormat: string;
  isPublic: boolean;
  sharingSlug: string | null;
  tags: string[];
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

async function assertParentInWorkspace(workspaceId: string, parentId?: string) {
  if (!parentId) return;
  const parent = await prisma.document.findFirst({
    where: { id: parentId, workspaceId },
    select: { id: true },
  });
  if (!parent) throw AppError.notFound(MESSAGES.document.notFound);
}

/** Create a document. Requires `document:write`. */
export async function createDocument(
  workspaceId: string,
  input: CreateDocumentInput,
): Promise<DocumentResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "document:write");

  const parsed = createDocumentSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid document input.", parsed.error.issues);
  }
  const { title, content, parentId, slug, contentFormat, isPublic, tags } =
    parsed.data;

  await assertParentInWorkspace(workspaceId, parentId ?? undefined);

  const finalSlug = slug?.trim() ? slug.trim() : uniqueSlug(title);

  const document = await prisma.document.create({
    data: {
      workspaceId,
      parentId: parentId ?? null,
      title,
      slug: finalSlug,
      content: content as object,
      contentFormat,
      isPublic,
      tags,
      createdBy: session.user.id,
      updatedBy: session.user.id,
      versions: {
        create: {
          version: 1,
          content: content as object,
          createdBy: session.user.id,
        },
      },
    },
    select: DOCUMENT_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "document.created",
    targetType: "document",
    targetId: document.id,
  });

  return document as DocumentResult;
}

/** Update document metadata (not content). Requires `document:write`. */
export async function updateDocument(
  workspaceId: string,
  documentId: string,
  input: UpdateDocumentInput,
): Promise<DocumentResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "document:write");

  const parsed = updateDocumentSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid document input.", parsed.error.issues);
  }
  const { content, parentId, slug, contentFormat, isPublic, tags, title } =
    parsed.data;

  await assertParentInWorkspace(workspaceId, parentId ?? undefined);

  const document = await prisma.document.update({
    where: { id: documentId },
    data: {
      ...(title ? { title } : {}),
      ...(parentId !== undefined ? { parentId: parentId ?? null } : {}),
      ...(slug ? { slug } : {}),
      ...(contentFormat ? { contentFormat } : {}),
      ...(isPublic !== undefined ? { isPublic } : {}),
      ...(tags ? { tags } : {}),
      ...(content !== undefined ? { content: content as object } : {}),
      updatedBy: session.user.id,
    },
    select: DOCUMENT_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "document.updated",
    targetType: "document",
    targetId: documentId,
  });

  return document as DocumentResult;
}

/** Update document content and snapshot a new version. Requires `document:write`. */
export async function updateDocumentContent(
  workspaceId: string,
  documentId: string,
  input: UpdateDocumentContentInput,
): Promise<DocumentResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "document:write");

  const parsed = updateDocumentContentSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid content input.", parsed.error.issues);
  }
  const { content, changeNote } = parsed.data;

  const current = await prisma.document.findFirst({
    where: { id: documentId, workspaceId },
    select: { version: true },
  });
  if (!current) throw AppError.notFound(MESSAGES.document.notFound);

  const nextVersion = current.version + 1;

  const document = await prisma.$transaction(async (tx) => {
    const updated = await tx.document.update({
      where: { id: documentId },
      data: {
        content: content as object,
        version: nextVersion,
        updatedBy: session.user.id,
      },
      select: DOCUMENT_SELECT,
    });

    await tx.documentVersion.create({
      data: {
        documentId,
        version: nextVersion,
        content: content as object,
        changeNote: changeNote ?? null,
        createdBy: session.user.id,
      },
    });

    return updated;
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "document.updated",
    targetType: "document",
    targetId: documentId,
    metadata: { version: nextVersion },
  });

  return document as DocumentResult;
}

/** Toggle public sharing for a document. Requires `document:share`. */
export async function toggleDocumentShare(
  workspaceId: string,
  documentId: string,
  input: ShareDocumentInput,
): Promise<{ isPublic: boolean; sharingSlug: string | null }> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "document:share");

  const parsed = shareDocumentSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid share input.", parsed.error.issues);
  }

  const current = await prisma.document.findFirst({
    where: { id: documentId, workspaceId },
    select: { isPublic: true, sharingSlug: true },
  });
  if (!current) throw AppError.notFound(MESSAGES.document.notFound);

  const isPublic = parsed.data.isPublic;
  const sharingSlug = isPublic
    ? current.sharingSlug ?? uniqueSlug(documentId, 8)
    : null;

  const updated = await prisma.document.update({
    where: { id: documentId },
    data: { isPublic, sharingSlug },
    select: { isPublic: true, sharingSlug: true },
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "document.shared",
    targetType: "document",
    targetId: documentId,
    metadata: { isPublic },
  });

  return updated;
}

/** Delete a document (and its children via cascade). Requires `document:delete`. */
export async function deleteDocument(
  workspaceId: string,
  documentId: string,
): Promise<void> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "document:delete");

  const existing = await prisma.document.findFirst({
    where: { id: documentId, workspaceId },
    select: { id: true },
  });
  if (!existing) throw AppError.notFound(MESSAGES.document.notFound);

  await prisma.document.delete({ where: { id: documentId } });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "document.deleted",
    targetType: "document",
    targetId: documentId,
  });
}
