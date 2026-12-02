import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-muted-foreground font-mono text-xs uppercase">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        The page you are looking for does not exist or you do not have access.
      </p>
      <Link
        href="/"
        className="bg-primary text-primary-foreground mt-6 rounded-lg px-4 py-2 text-xs font-semibold"
      >
        Back to Home
      </Link>
    </main>
  );
}
