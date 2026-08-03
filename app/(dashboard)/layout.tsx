import Sidebar from "@/components/layout/sidebar";
import Navbar from "@/components/layout/navbar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen">
      <Sidebar />

      <main className="flex flex-1 flex-col">
        <Navbar />

        <section className="flex-1 overflow-auto bg-zinc-100 p-8">
          {children}
        </section>
      </main>
    </div>
  );
}
