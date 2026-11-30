import { notFound } from "next/navigation";

import { DocumentEditorClient } from "@/components/documents/document-editor";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";

function coerceContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (content == null) return "";
  try {
    return JSON.stringify(content, null, 2);
  } catch {
    return String(content);
  }
}

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const context = await getWorkspaceContext();
  if (!context) notFound();
  const { id } = await params;

  const document = await prisma.document.findFirst({
    where: { id, workspaceId: context.workspace.id },
    select: {
      id: true,
      title: true,
      content: true,
      version: true,
      isPublic: true,
      sharingSlug: true,
      updatedAt: true,
    },
  });
  if (!document) notFound();

  return (
    <DocumentEditorClient
      workspaceId={context.workspace.id}
      documentId={document.id}
      initialTitle={document.title}
      initialContent={coerceContent(document.content)}
      version={document.version}
      isPublic={document.isPublic}
      sharingSlug={document.sharingSlug}
    />
  );
}
