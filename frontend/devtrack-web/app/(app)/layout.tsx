"use client";

import { useState } from "react";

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
      <div className="min-h-screen p-2 sm:p-3 lg:p-4">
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
    </ProtectedLayout>
  );
}
