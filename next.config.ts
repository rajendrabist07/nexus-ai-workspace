import type { NextConfig } from "next";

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
    const privateNoStoreHeaders = [
      {
        key: "Cache-Control",
        value: "private, no-store, max-age=0",
      },
    ];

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
      { source: "/api/(.*)", headers: privateNoStoreHeaders },
      { source: "/workspace", headers: privateNoStoreHeaders },
      { source: "/copilot", headers: privateNoStoreHeaders },
      { source: "/documents", headers: privateNoStoreHeaders },
      { source: "/tasks", headers: privateNoStoreHeaders },
      { source: "/workflows", headers: privateNoStoreHeaders },
      { source: "/settings", headers: privateNoStoreHeaders },
      { source: "/llms.txt", headers: publicCacheHeaders },
      { source: "/llms-full.txt", headers: publicCacheHeaders },
      { source: "/sitemap.xml", headers: publicCacheHeaders },
      { source: "/robots.txt", headers: publicCacheHeaders },
      { source: "/icon.svg", headers: publicCacheHeaders },
      { source: "/opengraph-image", headers: publicCacheHeaders },
    ];
  },
};

export default nextConfig;
