"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUp } from "@/lib/auth-client";
import { AlertCircle, ArrowRight, Loader2, Lock, Mail, User } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";

export default function RegisterForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const authPromise = signUp.email({ name, email, password });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                "Database connection timed out. Please verify DATABASE_URL in .env.",
              ),
            ),
          10000,
        ),
      );

      const result = await Promise.race([authPromise, timeoutPromise]);

      if (result && "error" in result && result.error) {
        setError(result.error.message ?? "Registration failed.");
        return;
      }

      router.push("/workspace");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create account. Could not reach server.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="bg-card text-card-foreground border-border rounded-2xl border p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo className="mb-4" />
          <h1 className="text-2xl font-bold tracking-tight">
            Create your account
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Start building your AI workspace in seconds
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold tracking-wider uppercase"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="text-muted-foreground absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Rajendra Bist"
                className="border-input bg-background focus:border-ring focus:ring-ring/20 w-full rounded-lg border py-2.5 pr-4 pl-10 text-sm transition-all focus:ring-2 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="email"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold tracking-wider uppercase"
            >
              Email address
            </label>
            <div className="relative">
              <Mail className="text-muted-foreground absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="border-input bg-background focus:border-ring focus:ring-ring/20 w-full rounded-lg border py-2.5 pr-4 pl-10 text-sm transition-all focus:ring-2 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold tracking-wider uppercase"
            >
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <Lock className="text-muted-foreground absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                className="border-input bg-background focus:border-ring focus:ring-ring/20 w-full rounded-lg border py-2.5 pr-4 pl-10 text-sm transition-all focus:ring-2 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-primary text-primary-foreground hover:opacity-90 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold shadow-sm transition disabled:pointer-events-none disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="text-muted-foreground mt-6 text-center text-xs">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-foreground font-semibold underline underline-offset-4"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
