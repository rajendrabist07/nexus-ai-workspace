import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <span className="rounded-full border px-4 py-1 text-sm font-medium">
          🚀 Next.js + TypeScript + Shadcn UI
        </span>

        <h1 className="mt-6 text-5xl font-bold tracking-tight">
          Nexus AI Workspace
        </h1>

        <p className="text-muted-foreground mt-6 max-w-2xl text-lg">
          A modern AI-powered workspace where teams can manage projects,
          collaborate on documents, communicate in real time, and boost
          productivity using intelligent AI tools.
        </p>

        <div className="mt-10 flex gap-4">
          <Button size="lg">Get Started</Button>

          <Button variant="outline" size="lg">
            Documentation
          </Button>
        </div>
      </section>
    </main>
  );
}
