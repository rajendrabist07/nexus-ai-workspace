import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { ArrowLeft, Lock } from "lucide-react";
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

export default async function PublicDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const document = await prisma.document.findUnique({
    where: { sharingSlug: slug },
    select: {
      id: true,
      title: true,
      content: true,
      version: true,
      isPublic: true,
      workspace: { select: { name: true, slug: true } },
    },
  });

  if (!document || !document.isPublic) notFound();

  const content = coerceContent(document.content);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-6 py-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to Nexus
      </Link>

      <div className="mt-6 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Shared document</Badge>
          {document.workspace && (
            <Badge variant="muted">{document.workspace.name}</Badge>
          )}
        </div>
        <h1 className="text-4xl font-bold tracking-tight">{document.title}</h1>
      </div>

      <Card className="mt-8 flex-1">
        <CardContent className="prose pt-6 [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_pre]:overflow-x-auto">
          <PublicDocumentMarkdown content={content} />
        </CardContent>
      </Card>

      <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Lock className="size-3" />
          Read-only shared view · version {document.version}
        </span>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Open Nexus
        </Link>
      </div>
    </main>
  );
}

/** Minimal, safe rendered markdown for the public share view. */
function PublicDocumentMarkdown({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="text-muted-foreground">This document has no content yet.</p>;
  }
  return <div dangerouslySetInnerHTML={{ __html: renderPlain(content) }} />;
}

/** Escapes HTML and applies a tiny set of markdown rules for safe rendering. */
function renderPlain(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const withCode = escaped.replace(
    /```([\s\S]*?)```/g,
    (_match, code: string) =>
      `<pre><code>${code.replace(/^\n+|\n+$/g, "")}</code></pre>`,
  );
  const lines = withCode.split("\n");
  const out: string[] = [];
  let inList = false;
  for (const line of lines) {
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (heading) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      const level = heading[1]!.length;
      out.push(`<h${level}>${heading[2]}</h${level}>`);
    } else if (bullet) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${bullet[1]}</li>`);
    } else if (line.trim() === "") {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(`<p>${line}</p>`);
    }
  }
  if (inList) out.push("</ul>");
  return out.join("\n");
}
