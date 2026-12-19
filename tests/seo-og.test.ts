import { describe, expect, it } from "vitest";
import { resolveSiteUrl, siteConfig } from "../config/site";
import {
  isPrivateRoute,
  PRIVATE_DISALLOW_PATHS,
  PRIVATE_ROUTES,
} from "../lib/seo/routes";
import { loadOgFonts } from "../lib/seo/og-fonts";
import { OG_HEIGHT, OG_WIDTH, truncateForOg } from "../lib/seo/og-template";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import OpenGraphImage, {
  contentType as ogContentType,
  size as ogSize,
} from "../app/opengraph-image";
import * as TwitterImage from "../app/twitter-image";

function assertSeoInvariants(input: {
  siteUrl: string;
  description: string;
  sitemapPaths: string[];
  ogWidth: number;
  ogHeight: number;
}) {
  if (!input.siteUrl.startsWith("https://") || input.siteUrl.includes("localhost")) {
    throw new Error(`Invalid production siteUrl: ${input.siteUrl}`);
  }
  if (input.description.trim().length < 80 || input.description.trim().length > 160) {
    throw new Error(`Description out of optimal bounds: ${input.description.length}`);
  }
  for (const p of input.sitemapPaths) {
    if (isPrivateRoute(p)) {
      throw new Error(`Private route leaked into sitemap: ${p}`);
    }
  }
  if (input.ogWidth !== 1200 || input.ogHeight !== 630) {
    throw new Error(`Invalid OG dimensions: ${input.ogWidth}x${input.ogHeight}`);
  }
}

describe("Technical SEO, Origin & Routing Privacy Architecture", () => {
  it("resolves production SITE_URL without localhost leaks and keeps description within 120-155 chars", () => {
    const prodUrl = resolveSiteUrl({ NODE_ENV: "production" } as NodeJS.ProcessEnv);
    expect(prodUrl).toBe("https://nexus-ai-workspace-iota.vercel.app");
    expect(siteConfig.description.length).toBeGreaterThanOrEqual(120);
    expect(siteConfig.description.length).toBeLessThanOrEqual(155);
  });

  it("synchronizes PRIVATE_ROUTES across robots.txt and sitemap.xml with zero leaks", async () => {
    const robotsConfig = robots();
    const rules = Array.isArray(robotsConfig.rules)
      ? robotsConfig.rules
      : [robotsConfig.rules];

    for (const rule of rules) {
      const disallowed = Array.isArray(rule.disallow)
        ? rule.disallow
        : rule.disallow
          ? [rule.disallow]
          : [];
      for (const priv of PRIVATE_DISALLOW_PATHS) {
        expect(disallowed).toContain(priv);
      }
    }

    const entries = await sitemap();
    const paths = entries.map((e) => new URL(e.url).pathname);
    for (const p of paths) {
      expect(isPrivateRoute(p)).toBe(false);
    }
    for (const priv of PRIVATE_ROUTES) {
      expect(paths).not.toContain(priv);
    }
  });

  it("sabotage check: catches localhost leak, empty description, private sitemap leak, and bad OG dimensions", () => {
    expect(() =>
      assertSeoInvariants({
        siteUrl: "http://localhost:3000",
        description: siteConfig.description,
        sitemapPaths: ["/"],
        ogWidth: 1200,
        ogHeight: 630,
      }),
    ).toThrow(/Invalid production siteUrl/);

    expect(() =>
      assertSeoInvariants({
        siteUrl: "https://nexus-ai-workspace-iota.vercel.app",
        description: "",
        sitemapPaths: ["/"],
        ogWidth: 1200,
        ogHeight: 630,
      }),
    ).toThrow(/Description out of optimal bounds/);

    expect(() =>
      assertSeoInvariants({
        siteUrl: "https://nexus-ai-workspace-iota.vercel.app",
        description: siteConfig.description,
        sitemapPaths: ["/", "/workspace"],
        ogWidth: 1200,
        ogHeight: 630,
      }),
    ).toThrow(/Private route leaked into sitemap/);

    expect(() =>
      assertSeoInvariants({
        siteUrl: "https://nexus-ai-workspace-iota.vercel.app",
        description: siteConfig.description,
        sitemapPaths: ["/"],
        ogWidth: 800,
        ogHeight: 600,
      }),
    ).toThrow(/Invalid OG dimensions/);
  });
});

describe("Industry-Grade OG Image Engineering", () => {
  it("loads local Space Grotesk & JetBrains Mono WOFF font buffers", async () => {
    const fonts = await loadOgFonts();
    expect(fonts.length).toBe(3);
    for (const font of fonts) {
      expect(font.data.byteLength).toBeGreaterThan(1000);
    }
  });

  it("safely truncates worst-case 80+ char titles, 2-word titles, and control characters", () => {
    const longTitle =
      "Enterprise Multi-Tenant Architecture Specification & Security Audit Report For Global Operations Teams 2026";
    const clamped = truncateForOg(longTitle, 82);
    expect(clamped.length).toBeLessThanOrEqual(82);
    expect(clamped.endsWith("…")).toBe(true);

    expect(truncateForOg("Short Title", 82)).toBe("Short Title");
    expect(truncateForOg("Spec\x00\n<Alert>\t#1", 82)).toBe("Spec <Alert> #1");
    expect(truncateForOg("   ", 82)).toBe("");
  });

  it("renders crisp 1200x630 PNG for both OpenGraph and Twitter cards", async () => {
    expect(ogSize).toEqual({ width: OG_WIDTH, height: OG_HEIGHT });
    expect(ogContentType).toBe("image/png");
    expect(TwitterImage.size).toEqual({ width: 1200, height: 630 });
    expect(TwitterImage.contentType).toBe("image/png");

    const response = await OpenGraphImage();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("image/png");

    const bytes = new Uint8Array(await response.arrayBuffer());
    // PNG magic bytes: 89 50 4E 47
    expect(bytes[0]).toBe(0x89);
    expect(bytes[1]).toBe(0x50);
    expect(bytes[2]).toBe(0x4e);
    expect(bytes[3]).toBe(0x47);
  });
});
