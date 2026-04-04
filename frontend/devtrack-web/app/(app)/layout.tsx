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
      <div className="min-h-screen px-3 py-3 sm:px-4 sm:py-4">
        <div className="mx-auto w-full max-w-[1480px] rounded-[32px] border border-white/70 bg-white/45 p-3 shadow-[0_24px_80px_-32px_rgba(15,23,42,0.3)] backdrop-blur-xl sm:p-4">
          <Navbar />
          <div className="mt-4 flex w-full gap-4 lg:gap-5">
            <Sidebar />
            <main className="min-w-0 flex-1">{children}</main>
          </div>
        </div>
      </div>
    </ProtectedLayout>
  );
}
