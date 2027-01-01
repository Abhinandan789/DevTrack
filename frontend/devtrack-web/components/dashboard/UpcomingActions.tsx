"use client";

import Link from "next/link";

import { Card } from "@/components/ui/card";
import {
  ArrowRightIcon,
  BookmarkIcon,
  CalendarIcon,
  ClockIcon,
} from "@/components/ui/icons";
import type { Application } from "@/services/applicationService";
import type { SavedJob } from "@/services/jobService";
import { compareDateOnly, formatDateOnly, parseDateOnly } from "@/utils/date";

type UpcomingAction = {
  id: string;
  href: string;
  Icon: typeof CalendarIcon;
  title: string;
  subtitle: string;
  accentClassName: string;
};

type UpcomingActionsProps = {
  applications: Application[];
  savedJobs: SavedJob[];
  appliedJobIds: Set<string>;
  isLoading?: boolean;
};

function formatDateLabel(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function buildActions(
  applications: Application[],
  savedJobs: SavedJob[],
  appliedJobIds: Set<string>,
) {
  const interviewActions: UpcomingAction[] = applications
    .filter((item) => item.status === 1 && parseDateOnly(item.interviewDate))
    .sort((left, right) => compareDateOnly(left.interviewDate, right.interviewDate))
    .slice(0, 2)
    .map((item) => ({
      id: `interview-${item.id}`,
      href: "/calendar",
      Icon: CalendarIcon,
      title: `Prepare for ${item.company}`,
      subtitle: `Interview ${formatDateOnly(item.interviewDate, { month: "short", day: "numeric" })} · All day · ${item.title}`,
      accentClassName:
        "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]",
    }));

  const savedActions: UpcomingAction[] = savedJobs
    .filter((item) => !appliedJobIds.has(item.jobId))
    .slice(0, 3)
    .map((item, index) => ({
      id: `saved-${item.id}`,
      href: "/saved",
      Icon: index === 0 ? ClockIcon : BookmarkIcon,
      title:
        index === 0 ? `Apply to ${item.company}` : `Revisit ${item.title}`,
      subtitle: `Saved ${formatDateLabel(item.savedAt)} · ${item.location}`,
      accentClassName:
        "border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]",
    }));

  return [...interviewActions, ...savedActions].slice(0, 4);
}

function UpcomingActionSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5">
      <div className="h-8 w-8 animate-pulse rounded-lg bg-[var(--bg-hover)]" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--bg-hover)]" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--bg-hover)]" />
      </div>
    </div>
  );
}

export function UpcomingActions({
  applications,
  savedJobs,
  appliedJobIds,
  isLoading = false,
}: UpcomingActionsProps) {
  const actions = buildActions(applications, savedJobs, appliedJobIds);

  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Action queue
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Next steps across interviews and shortlist
          </p>
        </div>
        <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {isLoading ? "…" : `${actions.length} queued`}
        </span>
      </div>

      <div className="mt-4 flex-1 space-y-2">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <UpcomingActionSkeleton key={index} />
          ))
        ) : actions.length > 0 ? (
          actions.map((action) => {
            const Icon = action.Icon;

            return (
              <Link
                key={action.id}
                href={action.href}
                className="group flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${action.accentClassName}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {action.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                    {action.subtitle}
                  </p>
                </div>
                <ArrowRightIcon className="h-3.5 w-3.5 text-[var(--text-muted)] opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </Link>
            );
          })
        ) : (
          <div className="flex h-full min-h-[140px] items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-4 text-center text-xs text-[var(--text-muted)]">
            Save a role or move an application forward to populate your queue.
          </div>
        )}
      </div>
    </Card>
  );
}
