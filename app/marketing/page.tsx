import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { MarketingView } from "@/components/marketing/marketing-view";

export const metadata: Metadata = {
  title: "Unified AI Operating System for Modern Teams",
  description: siteConfig.description,
  alternates: {
    canonical: "/marketing",
  },
};

export default function MarketingPage() {
  return <MarketingView />;
}
