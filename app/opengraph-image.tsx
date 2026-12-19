import { ImageResponse } from "next/og";
import { loadOgFonts } from "@/lib/seo/og-fonts";
import { OG_HEIGHT, OG_WIDTH, OgCardTemplate } from "@/lib/seo/og-template";

export const runtime = "nodejs";

export const alt = "Nexus AI Workspace — Enterprise Multimodal AI Workspace";
export const size = {
  width: OG_WIDTH,
  height: OG_HEIGHT,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const fonts = await loadOgFonts();

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow="Nexus AI Workspace"
        title="Enterprise Multimodal AI Workspace."
        subtitle="Universal context ingestion, zero-hallucination @RAG copilot, atomic PDF deliverables, and multi-tenant RBAC."
      />
    ),
    {
      ...size,
      fonts,
    },
  );
}
