import type { NextConfig } from "next";
import { PRIVATE_ROUTES } from "./lib/seo/routes";

const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma"],
  turbopack: {
    root: __dirname,
  },
  async headers() {
    const publicCacheHeaders = [
      {
        key: "Cache-Control",
        value: "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    ];
    const privateRouteHeaders = [
      {
        key: "Cache-Control",
        value: "private, no-store, max-age=0",
      },
      {
        key: "X-Robots-Tag",
        value: "noindex, nofollow, noarchive",
      },
    ];

    const privateEntries = PRIVATE_ROUTES.map((route) => ({
      source: route === "/api" ? "/api/(.*)" : route,
      headers: privateRouteHeaders,
    }));

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      ...privateEntries,
      { source: "/llms.txt", headers: publicCacheHeaders },
      { source: "/llms-full.txt", headers: publicCacheHeaders },
      { source: "/sitemap.xml", headers: publicCacheHeaders },
      { source: "/robots.txt", headers: publicCacheHeaders },
      { source: "/icon.svg", headers: publicCacheHeaders },
      { source: "/icon", headers: publicCacheHeaders },
      { source: "/opengraph-image", headers: publicCacheHeaders },
      { source: "/twitter-image", headers: publicCacheHeaders },
    ];
  },
};

export default nextConfig;
