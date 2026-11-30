/**
 * Central site configuration: branding, social metadata, and feature flags.
 * Used by metadata generators, the marketing site, and the dashboard chrome.
 */

export const siteConfig = {
  name: "Nexus AI Workspace",
  shortName: "Nexus",
  tagline: "The unified AI workspace for high-velocity teams.",
  description:
    "Nexus AI Workspace replaces the juggle of Notion, ChatGPT, Linear, Slack and Docs with one AI-powered operating system: smart docs, autonomous task orchestration, grounded AI chat, and built-in usage metering.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "https://nexus-ai-workspace.app",
  // Canonical origin used for SEO (sitemap, robots, OpenGraph).
  canonicalUrl:
    process.env.NEXT_PUBLIC_APP_URL ?? "https://nexus-ai-workspace.app",
  locale: "en_US",
  defaultOgImage: "/og/og-image.png",
  twitterHandle: "@nexusai",
  themeColor: "#6366f1",
} as const;

export const socialProfiles = {
  twitter: "https://twitter.com/nexusai",
  github: "https://github.com/rajendrabist07/nexus-ai-workspace",
  linkedin: "https://www.linkedin.com/company/nexus-ai-workspace",
} as const;

/** Feature flags toggled through environment configuration. */
export const featureFlags = {
  /** Enable real LLM providers when an API key is present. */
  aiProvidersEnabled: Boolean(
    process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY,
  ),
  /** Enable Stripe billing webhooks. */
  stripeEnabled: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
  /** Enable Razorpay billing webhooks. */
  razorpayEnabled: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
} as const;
