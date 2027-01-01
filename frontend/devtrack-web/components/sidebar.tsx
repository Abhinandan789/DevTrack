"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { ThemeToggle } from "@/components/theme-provider";
import {
  BookmarkIcon,
  BrandMark,
  BriefcaseIcon,
  CalendarIcon,
  CloseIcon,
  CommandIcon,
  FileTextIcon,
  HomeIcon,
  LayersIcon,
  SearchIcon,
} from "@/components/ui/icons";
import { useAuth } from "@/hooks/useAuth";
import { getResumeInfo, type ResumeInfo } from "@/services/resumeService";
import { getSavedSearches, type SavedSearch } from "@/services/searchService";
import { compareDateOnly, formatDateOnly, parseDateOnly } from "@/utils/date";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: HomeIcon },
  { href: "/jobs", label: "Discover Jobs", icon: BriefcaseIcon },
  { href: "/saved", label: "Saved Jobs", icon: BookmarkIcon },
  { href: "/applications", label: "Applications", icon: LayersIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
];

type SidebarProps = {
  mobileOpen?: boolean;
  onClose?: () => void;
  onOpenCommand?: () => void;
  onOpenProfile?: () => void;
};

function SidebarContent({
  onClose,
  onOpenCommand,
  onOpenProfile,
}: {
  onClose?: () => void;
  onOpenCommand?: () => void;
  onOpenProfile?: () => void;
}) {
  const pathname = usePathname();
  const { applications, isLoading } = useApplications();
  const { getUser } = useAuth();
  const user = getUser();
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [resumeInfo, setResumeInfo] = useState<ResumeInfo | null>(null);

  useEffect(() => {
    void getSavedSearches()
      .then((list) => setSavedSearches(list.slice(0, 4)))
      .catch(() => {
        // Optional sidebar shortcuts.
      });
    void getResumeInfo()
      .then(setResumeInfo)
      .catch(() => {
        // Optional sidebar status badge.
      });
  }, []);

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

  const interviewCount = useMemo(
    () => applications.filter((item) => item.status === 1).length,
    [applications],
  );

  const interviewDateLabel = interviewApplication?.interviewDate
    ? formatDateOnly(interviewApplication.interviewDate, { month: "short", day: "numeric" })
    : null;

  return (
    <div className="flex h-full flex-col overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-4">
      {/* Brand */}
      <div className="flex items-center justify-between gap-2 pb-4">
        <Link
          href="/dashboard"
          onClick={onClose}
          className="flex items-center gap-2.5 text-[var(--text-primary)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
            <BrandMark className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-extrabold tracking-[-0.03em]">
            DevTrack<span className="text-[var(--accent)]">.</span>
          </span>
        </Link>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Command trigger */}
      <button
        type="button"
        onClick={() => {
          onClose?.();
          onOpenCommand?.();
        }}
        className="mb-5 flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-medium text-[var(--text-muted)] shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
      >
        <span className="flex items-center gap-2">
          <SearchIcon className="h-3.5 w-3.5" />
          <span>Quick jump...</span>
        </span>
        <kbd className="inline-flex items-center gap-0.5 rounded-md bg-[var(--bg-surface-2)] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[var(--text-muted)]">
          <CommandIcon className="h-2.5 w-2.5" />K
        </kbd>
      </button>

      {/* Workspace nav */}
      <p className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
        Workspace
      </p>
      <nav className="space-y-1" aria-label="Workspace navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          const badge =
            item.href === "/applications" && !isLoading && applications.length > 0
              ? applications.length
              : item.href === "/calendar" && !isLoading && interviewCount > 0
                ? interviewCount
                : null;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 ${
                    isActive
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {badge !== null ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    isActive
                      ? "bg-[var(--accent)] text-white"
                      : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Saved views */}
      {savedSearches.length > 0 ? (
        <div className="mt-6">
          <p className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Saved views
          </p>
          <div className="space-y-0.5">
            {savedSearches.map((search) => (
              <Link
                key={search.id}
                href={
                  search.keyword
                    ? `/jobs?keyword=${encodeURIComponent(search.keyword)}`
                    : "/jobs"
                }
                onClick={onClose}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                <span className="truncate">{search.name}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Next Interview Spotlight (Miro canary yellow card!) */}
      <div className="mt-auto pt-5">
        <Link
          href="/calendar"
          onClick={onClose}
          className="block rounded-2xl border border-[var(--amber-border)] bg-[var(--tint-amber)] p-3.5 transition hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--amber)]">
              Next interview
            </span>
            {interviewDateLabel ? (
              <span className="rounded-full bg-[var(--amber-solid)] px-2 py-0.5 text-[10px] font-bold text-[#111111]">
                {interviewDateLabel}
              </span>
            ) : null}
          </div>
          {interviewApplication ? (
            <div className="mt-2">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                {interviewApplication.company}
              </p>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {interviewApplication.title}
              </p>
              <p className="mt-2 text-[11px] font-bold text-[var(--amber)]">
                All day · View calendar →
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              No interviews yet. Move any role to Interview to pin it here.
            </p>
          )}
        </Link>

        <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
          <Link
            href="/jobs?profile=1"
            onClick={onClose}
            className="flex items-center gap-2 rounded-xl border border-[var(--emerald-border)] bg-[var(--tint-emerald)] px-3 py-2 text-xs font-semibold text-[var(--emerald)] transition hover:opacity-90"
          >
            <FileTextIcon className="h-3.5 w-3.5" />
            <span className="truncate">
              {resumeInfo ? resumeInfo.resumeFileName : "Add resume & profile"}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onOpenProfile?.();
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-[var(--bg-hover)]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cta-bg)] text-xs font-bold text-[var(--cta-fg)]">
                {user?.initials ?? "D"}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-xs font-bold text-[var(--text-primary)]">
                  {user?.name ?? "DevTrack user"}
                </span>
                <span className="block truncate text-[11px] text-[var(--text-muted)]">
                  {user?.email || "Profile"}
                </span>
              </span>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  mobileOpen = false,
  onClose,
  onOpenCommand,
  onOpenProfile,
}: SidebarProps) {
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
      <aside className="sticky top-0 hidden h-screen w-[256px] shrink-0 lg:block">
        <SidebarContent
          onOpenCommand={onOpenCommand}
          onOpenProfile={onOpenProfile}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col animate-[fade-up_160ms_ease]">
            <SidebarContent
              onClose={onClose}
              onOpenCommand={onOpenCommand}
              onOpenProfile={onOpenProfile}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
