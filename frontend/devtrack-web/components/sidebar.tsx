"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/jobs", label: "Jobs" },
  { href: "/saved", label: "Saved" },
  { href: "/applications", label: "Applications" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-[250px] shrink-0 xl:block">
      <div className="flex h-full flex-col gap-4 rounded-[28px] border border-white/70 bg-white/85 p-4 shadow-md shadow-slate-200/70 backdrop-blur-sm">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50/90 p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-semibold text-white">
            D
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">DevTrack</p>
            <p className="text-xs text-slate-400">Job tracking workspace</p>
          </div>
        </div>

        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-blue-50 text-blue-700 shadow-sm"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    isActive ? "bg-blue-500" : "bg-slate-300"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="pt-2">
          <p className="px-1 text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
            Today
          </p>
        </div>

        <div className="rounded-[22px] bg-gradient-to-br from-amber-50 to-orange-50 p-4 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-amber-500 shadow-sm">
            Z
          </div>
          <h2 className="mt-4 text-sm font-semibold text-slate-900">
            Interview prep
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Amazon · Product Engineer
          </p>
          <p className="mt-3 text-xs font-medium text-amber-600">
            Tomorrow, 11:30 AM
          </p>
        </div>

        <div className="mt-auto rounded-[22px] bg-slate-900 p-4 text-white shadow-lg shadow-slate-900/15">
          <h2 className="text-sm font-semibold">Stay consistent</h2>
          <p className="mt-2 text-xs leading-5 text-slate-300">
            Review saved jobs, follow up on interviews, and keep your search
            momentum every day.
          </p>
        </div>
      </div>
    </aside>
  );
}
