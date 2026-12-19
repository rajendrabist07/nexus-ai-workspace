import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";
import {
  PRIVATE_DISALLOW_PATHS,
  PUBLIC_ALLOW_PATHS,
} from "@/lib/seo/routes";

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
] as const;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [...PUBLIC_ALLOW_PATHS],
        disallow: [...PRIVATE_DISALLOW_PATHS],
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: [...PUBLIC_ALLOW_PATHS],
        disallow: [...PRIVATE_DISALLOW_PATHS],
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
