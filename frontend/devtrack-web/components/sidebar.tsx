"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import {
  APPLICATIONS_CHANGED_EVENT,
  getApplications,
  type Application,
} from "@/services/applicationService";
import { getSavedJobs, type SavedJob } from "@/services/jobService";

function daysSince(dateValue: string) {
  const diff = Date.now() - new Date(dateValue).getTime();
  return Math.floor(diff / 86_400_000);
}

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
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      try {
        const [nextApplications, nextSavedJobs] = await Promise.all([
          getApplications(),
          getSavedJobs(),
        ]);
        if (active) {
          setApplications(nextApplications);
          setSavedJobs(nextSavedJobs);
        }
      } catch {
        if (active) {
          setApplications([]);
          setSavedJobs([]);
        }
      }
    }

    // Fetch on mount and on every navigation, and refresh when applications
    // change anywhere in the app (the sidebar previously showed stale data
    // because it only fetched once).
    void loadApplications();
    window.addEventListener(APPLICATIONS_CHANGED_EVENT, loadApplications);

    return () => {
      active = false;
      window.removeEventListener(APPLICATIONS_CHANGED_EVENT, loadApplications);
    };
  }, [pathname]);

  const interviewApplication = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return (
      applications
        .filter(
          (item) =>
            item.status === 1 &&
            item.interviewDate &&
            new Date(item.interviewDate).getTime() >= startOfToday.getTime(),
        )
        .sort(
          (left, right) =>
            new Date(left.interviewDate ?? 0).getTime() -
            new Date(right.interviewDate ?? 0).getTime(),
        )[0] ?? null
    );
  }, [applications]);

  const interviewDateLabel = interviewApplication?.interviewDate
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(interviewApplication.interviewDate))
    : null;

  const tip = useMemo(() => {
    const followUpCount = applications.filter(
      (item) => item.status === 0 && daysSince(item.appliedAt) >= 7,
    ).length;

    if (followUpCount > 0) {
      return {
        icon: "✉",
        title: "Follow-ups waiting",
        body: `${followUpCount} application${followUpCount === 1 ? "" : "s"} waiting 7+ days for a reply — a quick nudge keeps you top of mind.`,
      };
    }

    if (interviewApplication) {
      return {
        icon: "📅",
        title: "Interview prep",
        body: `Interview with ${interviewApplication.company} on ${interviewDateLabel ?? "the schedule"}. Review your notes and prepare questions.`,
      };
    }

    if (savedJobs.length > 0) {
      return {
        icon: "🚀",
        title: "Keep momentum",
        body: `You have ${savedJobs.length} saved role${savedJobs.length === 1 ? "" : "s"} — move one to Applied to keep your search moving.`,
      };
    }

    return {
      icon: "🎯",
      title: "Build momentum",
      body: "Save a few roles and move them forward — smart tips will show up here.",
    };
  }, [applications, savedJobs, interviewApplication, interviewDateLabel]);

  return (
    <div className="flex h-full flex-col gap-4 rounded-[24px] border border-white/70 bg-white/85 p-4 shadow-md shadow-slate-200/70 backdrop-blur-sm">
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
              onClick={onClose}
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

      <div className="rounded-[20px] bg-gradient-to-br from-amber-50 to-orange-50 p-4 shadow-sm">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-amber-500 shadow-sm">
          {interviewApplication ? "I" : "N"}
        </div>
        <h2 className="mt-4 text-sm font-semibold text-slate-900">
          {interviewApplication ? "Interview focus" : "No upcoming interviews"}
        </h2>
        {interviewApplication ? (
          <>
            <p className="mt-1 text-xs text-slate-500">
              {interviewApplication.company} - {interviewApplication.title}
            </p>
            <p className="mt-3 text-xs font-medium text-amber-600">
              {interviewDateLabel ?? "Interview stage"}
            </p>
          </>
        ) : (
          <p className="mt-1 text-xs text-slate-500">
            Move an application to Interview and it will show up here.
          </p>
        )}
      </div>

      <div className="mt-auto rounded-[20px] bg-slate-900 p-4 text-white shadow-lg shadow-slate-900/15">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-base">
          {tip.icon}
        </div>
        <h2 className="mt-3 text-sm font-semibold">{tip.title}</h2>
        <p className="mt-2 text-xs leading-5 text-slate-300">{tip.body}</p>
      </div>
    </div>
  );
}

export function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  return (
    <>
      <aside className="hidden w-[250px] shrink-0 xl:block">
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 xl:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/30 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 left-0 w-[290px] max-w-[88vw] p-2.5 animate-[fade-up_180ms_ease] sm:p-3">
            <SidebarContent onClose={onClose} />
          </div>
        </div>
      ) : null}
    </>
  );
}
