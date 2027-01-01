"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";

import { useApplications } from "@/components/applications-provider";
import { compareDateOnly, formatDateOnly, parseDateOnly } from "@/utils/date";

const navItems = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/jobs", label: "Jobs" },
  { href: "/saved", label: "Saved" },
  { href: "/applications", label: "Applications" },
  { href: "/calendar", label: "Calendar" },
];

type SidebarProps = {
  mobileOpen?: boolean;
  onClose?: () => void;
};

function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { applications } = useApplications();

  const interviewApplication = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return (
      applications
        .filter((item) => {
          if (item.status !== 1) {
            return false;
          }
          const date = parseDateOnly(item.interviewDate);
          return date !== null && date.getTime() >= startOfToday.getTime();
        })
        .sort((left, right) => compareDateOnly(left.interviewDate, right.interviewDate))[0] ?? null
    );
  }, [applications]);

  const interviewDateLabel = interviewApplication?.interviewDate
    ? formatDateOnly(interviewApplication.interviewDate)
    : null;

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto rounded-[24px] border border-white/70 bg-white/95 p-3.5 shadow-md shadow-slate-200/70 backdrop-blur-sm xl:gap-4 xl:bg-white/85 xl:p-4">
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50/90 p-2.5 xl:p-3">
        <div className="flex items-center gap-2.5 xl:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-semibold text-white xl:h-10 xl:w-10">
            D
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">DevTrack</p>
            <p className="text-xs text-slate-400">Job tracking workspace</p>
          </div>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
          >
            ×
          </button>
        ) : null}
      </div>

      <nav className="space-y-1 xl:space-y-1.5">
        {navItems.map((item) => {
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-medium transition xl:py-2.5 ${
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

      <div className="pt-1 xl:pt-2">
        <p className="px-1 text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400">
          Today
        </p>
      </div>

      <div className="rounded-[18px] bg-gradient-to-br from-amber-50 to-orange-50 p-3 shadow-sm xl:rounded-[20px] xl:p-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-xs font-semibold text-amber-500 shadow-sm xl:h-10 xl:w-10 xl:rounded-2xl">
          {interviewApplication ? "I" : "N"}
        </div>
        <h2 className="mt-2.5 text-sm font-semibold text-slate-900 xl:mt-4">
          {interviewApplication ? "Interview focus" : "No upcoming interviews"}
        </h2>
        {interviewApplication ? (
          <>
            <p className="mt-1 text-xs text-slate-500">
              {interviewApplication.company} - {interviewApplication.title}
            </p>
            <p className="mt-2 text-xs font-medium text-amber-600 xl:mt-3">
              {interviewDateLabel ?? "Interview stage"}
            </p>
          </>
        ) : (
          <p className="mt-1 text-xs text-slate-500">
            Move an application to Interview and it will show up here.
          </p>
        )}
      </div>

      <div className="mt-auto rounded-[18px] bg-slate-900 p-3.5 text-white shadow-lg shadow-slate-900/15 xl:rounded-[20px] xl:p-4">
        <h2 className="text-sm font-semibold">Stay consistent</h2>
        <p className="mt-1.5 text-xs leading-5 text-slate-300 xl:mt-2">
          Review saved jobs, follow up on interviews, and keep your search
          momentum every day.
        </p>
      </div>
    </div>
  );
}

export function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, onClose]);

  return (
    <>
      <aside className="hidden w-[250px] shrink-0 xl:block">
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/30 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 left-0 flex w-[290px] max-w-[88vw] flex-col p-2.5 animate-[fade-up_180ms_ease] sm:p-3">
            <SidebarContent onClose={onClose} />
          </div>
        </div>
      ) : null}
    </>
  );
}
