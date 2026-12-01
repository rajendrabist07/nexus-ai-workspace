export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-muted h-9 w-64 rounded-lg" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-card border-border h-32 rounded-xl border" />
        ))}
      </div>
      <div className="bg-card border-border h-64 rounded-xl border" />
    </div>
  );
}
