export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-6">
      {children}
    </main>
  );
}
