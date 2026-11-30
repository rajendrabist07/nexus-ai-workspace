import { notFound } from "next/navigation";

import { DocumentsClient } from "@/components/documents/documents-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";

export default async function DocumentsPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const documents = await prisma.document.findMany({
    where: { workspaceId: context.workspace.id },
    select: {
      id: true,
      title: true,
      parentId: true,
      isPublic: true,
      sharingSlug: true,
      tags: true,
      version: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <DocumentsClient
      workspaceId={context.workspace.id}
      documents={documents.map((d) => ({
        id: d.id,
        title: d.title,
        parentId: d.parentId,
        isPublic: d.isPublic,
        sharingSlug: d.sharingSlug,
        tags: d.tags,
        version: d.version,
        updatedAt: d.updatedAt.toISOString(),
      }))}
    />
  );
}
