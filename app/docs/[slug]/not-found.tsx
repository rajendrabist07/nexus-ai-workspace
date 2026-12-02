import Link from "next/link";

export default function PublicDocNotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-bold">Document not found</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        This document is either private or no longer exists.
      </p>
      <Link
        href="/"
        className="bg-primary text-primary-foreground mt-6 rounded-lg px-4 py-2 text-xs font-semibold"
      >
        Go Home
      </Link>
    </main>
  );
}
