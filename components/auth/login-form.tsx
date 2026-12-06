"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { signIn } from "@/lib/auth-client";
import { BrandLogo } from "@/components/shared/brand-logo";
import { DemoLoginButton } from "@/components/auth/demo-login-button";

export default function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const authPromise = signIn.email({ email: email.trim(), password });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                "Authentication request timed out. Please verify DATABASE_URL.",
              ),
            ),
          12000,
        ),
      );

      const result = await Promise.race([authPromise, timeoutPromise]);

      if (result && "error" in result && result.error) {
        setError(result.error.message ?? "Invalid email or password.");
        return;
      }

      toast.success("Signed in successfully");
      router.push("/workspace");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Login failed. Could not reach authentication server.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[400px]">
      <div className="bg-card text-card-foreground border-border overflow-hidden rounded-2xl border shadow-2xl">
        <div className="p-7 sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <BrandLogo className="mb-3" showText={false} />
            <h1 className="text-xl font-bold tracking-tight">
              Sign in to Nexus AI
            </h1>
            <p className="text-muted-foreground mt-1 text-xs">
              Welcome back! Please enter your details.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="text-foreground mb-1.5 block text-xs font-medium"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@company.com"
                  className="border-input bg-background focus:border-ring focus:ring-ring/20 w-full rounded-lg border py-2.5 pr-3.5 pl-9 text-sm transition focus:ring-2 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="text-foreground mb-1.5 block text-xs font-medium"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Enter your password"
                  className="border-input bg-background focus:border-ring focus:ring-ring/20 w-full rounded-lg border py-2.5 pr-10 pl-9 text-sm transition focus:ring-2 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="bg-brand text-brand-foreground flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold shadow-sm transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="bg-border h-px flex-1" />
            <span className="text-muted-foreground font-mono text-[10px] uppercase">
              Evaluator Access
            </span>
            <div className="bg-border h-px flex-1" />
          </div>

          <DemoLoginButton
            label="One-Click Demo / Recruiter Access"
            className="border-border bg-secondary/70 hover:border-brand/60 hover:bg-accent flex w-full items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition disabled:opacity-60"
          />

          <p className="text-muted-foreground mt-6 text-center text-xs">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="text-foreground font-semibold underline underline-offset-4"
            >
              Sign up
            </Link>
          </p>
        </div>

        <div className="border-border bg-secondary/40 text-muted-foreground flex items-center justify-center gap-1.5 border-t py-3 text-[11px]">
          <ShieldCheck className="text-brand h-3.5 w-3.5" />
          <span>Secured by Nexus Auth</span>
        </div>
      </div>
    </div>
  );
}
