import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { marketingNav } from "@/config/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import {
  FaqAccordion,
  FeatureBento,
  InteractivePlayground,
  PricingSection,
} from "@/components/marketing/interactive-demo";

export function MarketingView() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: siteConfig.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: siteConfig.description,
    url: siteConfig.url,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <div className="bg-background text-foreground min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-border bg-background/80 sticky top-0 z-40 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {marketingNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-muted-foreground hover:text-foreground text-xs font-medium transition"
              >
                {item.title}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground px-3 py-1.5 text-xs font-medium"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="bg-brand text-brand-foreground rounded-lg px-3.5 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-4 py-16 sm:px-6">
        <section className="bg-ledger-grid border-border bg-card/40 mx-auto flex max-w-4xl flex-col items-center rounded-xl border px-6 py-14 text-center sm:px-10">
          <span className="border-border bg-secondary inline-flex items-center gap-2 rounded-md border px-3 py-1 font-mono text-xs font-medium text-brand">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Multi-Tenant RBAC • RAG Copilot • Credit Ledger</span>
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
            Replace tool fatigue with one{" "}
            <span className="text-brand">AI Workspace</span>
          </h1>

          <p className="text-muted-foreground mt-5 max-w-2xl text-base leading-relaxed sm:text-lg">
            Unify Smart Docs, Kanban Task Orchestration, Context-Aware AI
            Copilot, and Prompt Workflows inside a single tenant-isolated
            operating ledger.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/register"
              className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition hover:opacity-90"
            >
              <span>Create Free Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="border-border bg-card hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-6 py-3 text-sm font-semibold transition"
            >
              <span>Sign In to Workspace</span>
            </Link>
          </div>
        </section>

        <section id="playground" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Interactive AI Playground
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Switch between Copilot, Task Orchestrator, and Workflow Studio.
            </p>
          </div>
          <InteractivePlayground />
        </section>

        <section id="features" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Engineered for Production Teams
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Every module shares a unified workspace context and RBAC security
              boundary.
            </p>
          </div>
          <FeatureBento />
        </section>

        <section id="pricing" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Transparent SaaS Pricing
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Start free with 250 monthly AI credits and scale as your team
              grows.
            </p>
          </div>
          <PricingSection />
        </section>

        <section id="faq" className="space-y-6 pb-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>
          <FaqAccordion />
        </section>
      </main>

      <footer className="border-border border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6">
          <BrandLogo />
          <p className="text-muted-foreground">
            Nexus AI Workspace — Built with Next.js App Router, Prisma, and
            Better Auth.
          </p>
        </div>
      </footer>
    </div>
  );
}
