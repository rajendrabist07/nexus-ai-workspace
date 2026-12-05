"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  createDocumentSchema,
  deleteDocumentSchema,
  updateDocumentSchema,
} from "@/lib/validations/document";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  createDocument,
  deleteDocument,
  getDocumentArtifacts,
  getDocumentVersions,
  restoreDocumentVersion,
  updateDocument,
} from "@/services/document.service";
import { MESSAGES } from "@/constants/messages";
import { toActionError } from "@/lib/errors";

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
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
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
    return { success: false, error: toActionError(error) };
  }
}

export async function getDocumentArtifactsAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const artifacts = await getDocumentArtifacts(
      parsed.data.workspaceId,
      parsed.data.id,
      user.id,
    );
    return { success: true, data: artifacts };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function updateDocumentAction(input: {
  id: string;
  workspaceId: string;
  title?: string;
  content?: string;
  isPublic?: boolean;
  expectedVersion?: number;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = updateDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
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
    return { success: false, error: toActionError(error) };
  }
}

export async function getDocumentArtifactsAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const artifacts = await getDocumentArtifacts(
      parsed.data.workspaceId,
      parsed.data.id,
      user.id,
    );
    return { success: true, data: artifacts };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function deleteDocumentAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    await deleteDocument(parsed.data.workspaceId, parsed.data.id, user.id);
    revalidatePath("/documents");
    return { success: true };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function getDocumentArtifactsAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const artifacts = await getDocumentArtifacts(
      parsed.data.workspaceId,
      parsed.data.id,
      user.id,
    );
    return { success: true, data: artifacts };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function getDocumentVersionsAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const versions = await getDocumentVersions(
      parsed.data.workspaceId,
      parsed.data.id,
      user.id,
    );
    return { success: true, data: versions };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function getDocumentArtifactsAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const artifacts = await getDocumentArtifacts(
      parsed.data.workspaceId,
      parsed.data.id,
      user.id,
    );
    return { success: true, data: artifacts };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function restoreDocumentVersionAction(
  workspaceId: string,
  documentId: string,
  versionId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success || !versionId) {
    return {
      success: false,
      error: MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const restored = await restoreDocumentVersion(
      parsed.data.workspaceId,
      parsed.data.id,
      versionId,
      user.id,
    );
    revalidatePath("/documents");
    return { success: true, data: restored };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function getDocumentArtifactsAction(
  workspaceId: string,
  documentId: string,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteDocumentSchema.safeParse({
    workspaceId,
    id: documentId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    const artifacts = await getDocumentArtifacts(
      parsed.data.workspaceId,
      parsed.data.id,
      user.id,
    );
    return { success: true, data: artifacts };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}
