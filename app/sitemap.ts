import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { prisma } from "@/lib/prisma/client";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url.replace(/\/$/, "");
  const lastModified = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/llms.txt`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/llms-full.txt`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/register`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/login`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  try {
    const publicDocs = await prisma.document.findMany({
      where: { isPublic: true, deletedAt: null, publicSlug: { not: null } },
      select: { publicSlug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const docEntries: MetadataRoute.Sitemap = publicDocs
      .filter((d): d is { publicSlug: string; updatedAt: Date } => Boolean(d.publicSlug))
      .map((d) => ({
        url: `${baseUrl}/docs/${encodeURIComponent(d.publicSlug)}`,
        lastModified: d.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
      }));

    return [...staticEntries, ...docEntries];
  } catch {
    // Graceful fallback during static build or when DB is unreachable
    return staticEntries;
  }
}
