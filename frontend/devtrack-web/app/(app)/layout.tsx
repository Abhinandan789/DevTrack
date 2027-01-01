"use client";

import { useState } from "react";

import { ApplicationsProvider } from "@/components/applications-provider";
import { Navbar } from "@/components/navbar";
import { Sidebar } from "@/components/sidebar";
import { ProtectedLayout } from "@/components/protected-layout";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <ProtectedLayout>
      <ApplicationsProvider>
        <div className="min-h-screen px-1.5 py-1.5 sm:px-3 sm:py-3">
          <div className="mx-auto w-full max-w-[1480px] rounded-[28px] border border-white/70 bg-white/45 p-2 shadow-[0_24px_80px_-32px_rgba(15,23,42,0.3)] backdrop-blur-xl sm:p-3">
            <Navbar onMenuToggle={() => setIsSidebarOpen(true)} />
            <div className="mt-3 flex w-full gap-3 lg:gap-4">
              <Sidebar
                mobileOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
              />
              <main className="min-w-0 flex-1 animate-[fade-up_220ms_ease]">
                {children}
              </main>
            </div>
          </div>
        </div>
      </ApplicationsProvider>
    </ProtectedLayout>
  );
}
