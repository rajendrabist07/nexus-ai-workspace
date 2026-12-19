import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getPublicDocumentBySlug } from "@/services/document.service";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = await getPublicDocumentBySlug(slug);
  if (!doc) {
    return {
      title: "Shared Document",
      robots: { index: false, follow: false },
    };
  }
  const summary = doc.content
    .replace(/[#>*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 155);

  const ogImageUrl = `/docs/${encodeURIComponent(slug)}/opengraph-image`;
  const resolvedDesc =
    summary || `Public shared Smart Doc from ${doc.workspace.name}.`;

  return {
    title: doc.title,
    description: resolvedDesc,
    alternates: { canonical: `/docs/${encodeURIComponent(slug)}` },
    openGraph: {
      title: doc.title,
      description: resolvedDesc,
      type: "article",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: doc.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: doc.title,
      description: resolvedDesc,
      images: [ogImageUrl],
    },
  };
}

export default async function PublicDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = await getPublicDocumentBySlug(slug);
  if (!doc) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between border-b pb-4">
        <div>
          <p className="text-muted-foreground text-xs">
            {doc.workspace.name} • Shared Document (v{doc.version})
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {doc.title}
          </h1>
        </div>
        <Link
          href="/"
          className="border-border hover:bg-accent rounded-lg border px-3 py-1.5 text-xs font-medium"
        >
          Nexus AI Workspace
        </Link>
      </div>

      <article className="prose prose-invert max-w-none">
        <MarkdownRenderer content={doc.content} />
      </article>
    </main>
  );
}
