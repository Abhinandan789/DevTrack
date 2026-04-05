"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/hooks/useAuth";

const titles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/jobs": "Jobs",
  "/saved": "Saved Jobs",
  "/applications": "Applications",
};

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { getUser, logout } = useAuth();
  const pathname = usePathname();
  const title = titles[pathname] ?? "DevTrack";
  const user = getUser();

  return (
    <header className="rounded-[24px] border border-white/70 bg-white/85 px-4 py-4 shadow-md shadow-slate-200/70 backdrop-blur sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-slate-400">
            DevTrack
          </p>
          <h1 className="mt-1 text-xl font-semibold text-slate-950">{title}</h1>
        </div>

        <div className="hidden min-w-[280px] flex-1 items-center justify-center lg:flex">
          <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-3 text-sm text-slate-400">
            <span className="text-slate-300">O</span>
            <span>Search jobs, companies, activity</span>
          </div>
        </div>

        <div className="relative flex items-center gap-3">
          <div className="hidden rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 sm:block">
            12 jobs synced
          </div>
          <button
            type="button"
            onClick={() => setIsOpen((current) => !current)}
            className="flex items-center gap-3 rounded-full border border-slate-200 bg-slate-50/95 px-3 py-2 text-sm text-slate-700 shadow-sm"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-semibold text-white">
              {user?.initials ?? "D"}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block font-medium text-slate-900">
                {user?.name ?? "DevTrack user"}
              </span>
              <span className="block text-xs text-slate-400">
                {user?.email || "Profile + logout"}
              </span>
            </span>
          </button>

          {isOpen ? (
            <div className="absolute right-0 top-full z-20 mt-3 w-48 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-200/70">
              <button
                type="button"
                className="block w-full rounded-xl px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-50"
              >
                Profile
              </button>
              <button
                type="button"
                onClick={logout}
                className="block w-full rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
              >
                Logout
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
