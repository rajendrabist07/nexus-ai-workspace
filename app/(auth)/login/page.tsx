import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import LoginForm from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign In & Live Demo Access",
  description:
    "Sign in to Nexus AI Workspace or launch an isolated One-Click Demo / Recruiter Evaluator workspace.",
  alternates: { canonical: "/login" },
};

export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}
