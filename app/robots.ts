import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

const PUBLIC_ALLOW = ["/", "/llms.txt", "/llms-full.txt", "/login", "/register", "/docs/"];
const PRIVATE_DISALLOW = [
  "/api/",
  "/workspace",
  "/copilot",
  "/documents",
  "/tasks",
  "/workflows",
  "/settings",
];

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
] as const;

export default function robots(): MetadataRoute.Robots {
  const baseUrl = siteConfig.url.replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      })),
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
