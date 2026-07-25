export function Sidebar() {
  return (
    <aside className="bg-background w-64 border-r">
      <div className="p-6">
        <h2 className="text-xl font-bold">Nexus AI</h2>

        <nav className="mt-8 space-y-2">
          <p className="hover:bg-muted rounded-lg p-2">Dashboard</p>

          <p className="hover:bg-muted rounded-lg p-2">Projects</p>

          <p className="hover:bg-muted rounded-lg p-2">Tasks</p>

          <p className="hover:bg-muted rounded-lg p-2">Documents</p>

          <p className="hover:bg-muted rounded-lg p-2">AI Chat</p>
        </nav>
      </div>
    </aside>
  );
}
