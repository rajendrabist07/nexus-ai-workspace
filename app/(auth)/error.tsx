"use client";

export default function AuthError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="bg-card border-border mx-auto mt-16 max-w-sm rounded-xl border p-6 text-center">
      <h2 className="text-base font-semibold">Authentication Error</h2>
      <p className="text-muted-foreground mt-2 text-xs">
        {error.message || "Unable to complete authentication."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="bg-primary text-primary-foreground mt-4 rounded-lg px-4 py-2 text-xs font-semibold"
      >
        Retry
      </button>
    </div>
  );
}
