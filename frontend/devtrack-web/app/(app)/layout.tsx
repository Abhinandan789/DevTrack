import { Navbar } from "@/components/navbar";
import { Sidebar } from "@/components/sidebar";
import { ProtectedLayout } from "@/components/protected-layout";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ProtectedLayout>
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="mx-auto flex w-full max-w-7xl gap-6 px-4 py-6 sm:px-6">
          <Sidebar />
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </ProtectedLayout>
  );
}
