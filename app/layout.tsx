import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Nexus AI Workspace",
    template: "%s | Nexus AI Workspace",
  },
  description:
    "A modern AI-powered workspace for projects, tasks, documents, collaboration, and productivity.",
  applicationName: "Nexus AI Workspace",
  keywords: [
    "Next.js",
    "AI",
    "Workspace",
    "Project Management",
    "Collaboration",
    "Productivity",
  ],
  authors: [
    {
      name: "Rajendra Bist",
    },
  ],
};

type RootLayoutProps = Readonly<{
  children: React.ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
