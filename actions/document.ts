"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  createDocumentSchema,
  updateDocumentSchema,
} from "@/lib/validations/document";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  createDocument,
  deleteDocument,
  updateDocument,
} from "@/services/document.service";
import { MESSAGES } from "@/constants/messages";

export async function createDocumentAction(input: {
  workspaceId: string;
  title: string;
  content?: string;
  parentId?: string | null;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = createDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const doc = await createDocument(user.id, parsed.data);
    revalidatePath("/documents");
    revalidatePath("/");
    return { success: true, data: doc };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

export async function updateDocumentAction(input: {
  id: string;
  workspaceId: string;
  title?: string;
  content?: string;
  isPublic?: boolean;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = updateDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const doc = await updateDocument(user.id, parsed.data);
    revalidatePath("/documents");
    return { success: true, data: doc };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

export async function deleteDocumentAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  try {
    await requireWorkspacePermission(user.id, workspaceId, "content:write");
    await deleteDocument(workspaceId, documentId);
    revalidatePath("/documents");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}
