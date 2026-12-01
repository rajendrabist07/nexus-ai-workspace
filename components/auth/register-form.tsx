"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { signUp } from "@/lib/auth-client";
import { BrandLogo } from "@/components/shared/brand-logo";

function getPasswordChecks(pw: string) {
  return [
    { label: "8+ characters", ok: pw.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(pw) },
    { label: "Number", ok: /[0-9]/.test(pw) },
  ];
}

export default function RegisterForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const checks = getPasswordChecks(password);
  const score = checks.filter((c) => c.ok).length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const authPromise = signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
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
        setError(result.error.message ?? "Registration failed.");
        return;
      }

      toast.success("Account & workspace created");
      router.push("/workspace");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create account. Could not reach authentication server.",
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
              Create your account
            </h1>
            <p className="text-muted-foreground mt-1 text-xs">
              Start your multi-tenant AI workspace in seconds.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="name"
                className="text-foreground mb-1.5 block text-xs font-medium"
              >
                Full name
              </label>
              <div className="relative">
                <User className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Rajendra Bist"
                  className="border-input bg-background focus:border-ring focus:ring-ring/20 w-full rounded-lg border py-2.5 pr-3.5 pl-9 text-sm transition focus:ring-2 focus:outline-none"
                />
              </div>
            </div>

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
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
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

              {password.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="grid grid-cols-3 gap-1">
                    {[1, 2, 3].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full transition-colors ${
                          score >= step
                            ? score === 3
                              ? "bg-emerald-500"
                              : "bg-amber-500"
                            : "bg-secondary"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {checks.map((c) => (
                      <span
                        key={c.label}
                        className={`inline-flex items-center gap-1 text-[10px] ${
                          c.ok ? "text-emerald-400" : "text-muted-foreground"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {c.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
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
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-muted-foreground mt-6 text-center text-xs">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-foreground font-semibold underline underline-offset-4"
            >
              Sign in
            </Link>
          </p>
        </div>

        <div className="border-border bg-secondary/40 text-muted-foreground flex items-center justify-center gap-1.5 border-t py-3 text-[11px]">
          <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
          <span>Secured by Nexus Auth</span>
        </div>
      </div>
    </div>
  );
}
