import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { createDocument } from "@/app/actions/documents";
import {
  createDocumentSchema,
  listDocumentsQuerySchema,
} from "@/lib/validations/document";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

const DOCUMENT_LIST_SELECT = {
  id: true,
  workspaceId: true,
  parentId: true,
  title: true,
  slug: true,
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

/** GET /api/documents?workspaceId=... — list workspace documents. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "document:read");

    const url = new URL(request.url);
    const parsed = listDocumentsQuerySchema.safeParse({
      parentId: url.searchParams.get("parentId") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const where: Record<string, unknown> = { workspaceId };
    if (parsed.success && parsed.data.parentId) {
      where.parentId = parsed.data.parentId;
    }
    if (parsed.success && parsed.data.q) {
      const q = parsed.data.q.toLowerCase();
      where.OR = [
        { title: { contains: q } },
        { content: { contains: q } },
      ];
    }

    const documents = await prisma.document.findMany({
      where,
      select: DOCUMENT_LIST_SELECT,
      orderBy: { updatedAt: "desc" },
      take: parsed.success ? parsed.data.limit : 50,
    });

    return ok({ documents });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/documents?workspaceId=... — create a document. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, createDocumentSchema);
    const document = await createDocument(workspaceId, input);
    return ok({ document }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
