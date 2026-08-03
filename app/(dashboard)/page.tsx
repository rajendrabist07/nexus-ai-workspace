import StatCard from "@/components/dashboard/stat-card";

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold">Welcome back 👋</h1>

        <p className="text-gray-500">Here is your workspace overview.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <StatCard title="Projects" value={0} />

        <StatCard title="Tasks" value={0} />

        <StatCard title="Members" value={1} />
      </div>
    </div>
  );
}
