import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import RegisterForm from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create Free Workspace",
  description:
    "Register for Nexus AI Workspace and auto-provision an isolated multi-tenant workspace with a Sandbox Evaluator Pass.",
  alternates: { canonical: "/register" },
};

export default function RegisterPage() {
  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}
