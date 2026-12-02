import Link from "next/link";

export default function DashboardNotFound() {
  return (
    <div className="bg-card border-border mx-auto mt-16 max-w-md rounded-2xl border p-8 text-center">
      <p className="text-muted-foreground font-mono text-xs uppercase">404</p>
      <h2 className="mt-2 text-lg font-semibold">Workspace resource not found</h2>
      <p className="text-muted-foreground mt-2 text-xs">
        This item may have been deleted or belongs to another workspace.
      </p>
      <Link
        href="/workspace"
        className="bg-primary text-primary-foreground mt-5 inline-block rounded-lg px-4 py-2 text-xs font-semibold"
      >
        Return to Workspace
      </Link>
    </div>
  );
}
