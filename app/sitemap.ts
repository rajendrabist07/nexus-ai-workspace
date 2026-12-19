import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";
import { prisma } from "@/lib/prisma/client";
import { isPrivateRoute, PUBLIC_STATIC_ROUTES } from "@/lib/seo/routes";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_STATIC_ROUTES.filter(
    (entry) => !isPrivateRoute(entry.path),
  ).map((entry) => ({
    url: `${SITE_URL}${entry.path}`,
    lastModified,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  try {
    const publicDocs = await prisma.document.findMany({
      where: { isPublic: true, deletedAt: null, publicSlug: { not: null } },
      select: { publicSlug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const docEntries: MetadataRoute.Sitemap = publicDocs
      .filter((d): d is { publicSlug: string; updatedAt: Date } =>
        Boolean(d.publicSlug),
      )
      .map((d) => `/docs/${encodeURIComponent(d.publicSlug)}`)
      .filter((path) => !isPrivateRoute(path))
      .map((path, idx) => ({
        url: `${SITE_URL}${path}`,
        lastModified: publicDocs[idx]?.updatedAt ?? lastModified,
        changeFrequency: "weekly",
        priority: 0.7,
      }));

    return [...staticEntries, ...docEntries];
  } catch {
    // Graceful fallback during static build or when DB is unreachable
    return staticEntries;
  }
}
