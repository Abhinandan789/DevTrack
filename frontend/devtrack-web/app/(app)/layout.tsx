"use client";

import { useEffect, useState } from "react";

import { ApplicationsProvider } from "@/components/applications-provider";
import { CommandPalette } from "@/components/command-palette";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { Navbar } from "@/components/navbar";
import { ProtectedLayout } from "@/components/protected-layout";
import { Sidebar } from "@/components/sidebar";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandOpen((open) => !open);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <ProtectedLayout>
      <ApplicationsProvider>
        <div className="flex min-h-screen w-full max-w-full overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <Sidebar
            mobileOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onOpenCommand={() => setIsCommandOpen(true)}
            onOpenProfile={() => setIsProfileOpen(true)}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <Navbar
              onMenuToggle={() => setIsSidebarOpen(true)}
              onOpenCommand={() => setIsCommandOpen(true)}
              isProfileOpen={isProfileOpen}
              setIsProfileOpen={setIsProfileOpen}
            />
            <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 animate-[fade-up_180ms_ease] px-3.5 py-4 pb-24 sm:px-5 lg:px-6 lg:pb-8">
              {children}
            </main>
          </div>
          <MobileBottomNav />
          <CommandPalette
            isOpen={isCommandOpen}
            onClose={() => setIsCommandOpen(false)}
          />
        </div>
      </ApplicationsProvider>
    </ProtectedLayout>
  );
}
