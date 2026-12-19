import { ImageResponse } from "next/og";
import { getPublicDocumentBySlug } from "@/services/document.service";
import { loadOgFonts } from "@/lib/seo/og-fonts";
import { OG_HEIGHT, OG_WIDTH, OgCardTemplate } from "@/lib/seo/og-template";

export const runtime = "nodejs";

export const alt = "Nexus Smart Doc — Shared Knowledge Artifact";
export const size = {
  width: OG_WIDTH,
  height: OG_HEIGHT,
};
export const contentType = "image/png";

export default async function DocOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, fonts] = await Promise.all([params, loadOgFonts()]);
  const doc = await getPublicDocumentBySlug(slug).catch(() => null);

  const title = doc?.title ?? "Shared Smart Doc";
  const summary = doc
    ? doc.content
        .replace(/[#>*_`]/g, "")
        .replace(/\s+/g, " ")
        .trim()
    : "Versioned Markdown knowledge artifact published from Nexus AI Workspace.";
  const workspaceName = doc?.workspace?.name ?? "Nexus AI Workspace";

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow={workspaceName}
        title={title}
        subtitle={summary}
        tags={[
          "SMART DOC",
          `V${doc?.version ?? 1}`,
          "MARKDOWN ARTIFACT",
          "NEXUS AI",
        ]}
      />
    ),
    {
      ...size,
      fonts,
    },
  );
}
