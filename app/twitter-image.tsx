import OpenGraphImage from "./opengraph-image";
import { OG_HEIGHT, OG_WIDTH } from "@/lib/seo/og-template";

export const runtime = "nodejs";
export const alt = "Nexus AI Workspace — Enterprise Multimodal AI Workspace";
export const size = {
  width: OG_WIDTH,
  height: OG_HEIGHT,
};
export const contentType = "image/png";

export default function TwitterImage() {
  return OpenGraphImage();
}
