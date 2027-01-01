"use client";

import { Card } from "@/components/ui/card";
import {
  AwardIcon,
  BookmarkIcon,
  CalendarIcon,
  SendIcon,
} from "@/components/ui/icons";
import type { Application } from "@/services/applicationService";
import type { SavedJob } from "@/services/jobService";

type RecentActivityItem = {
  id: string;
  Icon: typeof SendIcon;
  title: string;
  subtitle: string;
  date: number;
  iconClassName: string;
};

type RecentActivityProps = {
  applications: Application[];
  savedJobs: SavedJob[];
  isLoading?: boolean;
};

function formatDateLabel(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function buildActivity(applications: Application[], savedJobs: SavedJob[]) {
  const applicationItems: RecentActivityItem[] = applications.flatMap((item) => {
    const baseDate = new Date(item.appliedAt).getTime();
    const items: RecentActivityItem[] = [
      {
        id: `applied-${item.id}`,
        Icon: SendIcon,
        title: `Applied to ${item.company}`,
        subtitle: `${item.title} · ${formatDateLabel(item.appliedAt)}`,
        date: baseDate,
        iconClassName:
          "border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]",
      },
    ];

    if (item.status === 1) {
      const updatedLabel = item.updatedAt ?? item.appliedAt;
      items.unshift({
        id: `interview-${item.id}`,
        Icon: CalendarIcon,
        title: `Moved to Interview`,
        subtitle: `${item.company} · ${formatDateLabel(updatedLabel)}`,
        date: new Date(updatedLabel).getTime(),
        iconClassName:
          "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]",
      });
    }

    if (item.status === 3) {
      const updatedLabel = item.updatedAt ?? item.appliedAt;
      items.unshift({
        id: `offer-${item.id}`,
        Icon: AwardIcon,
        title: `Offer received`,
        subtitle: `${item.company} · ${formatDateLabel(updatedLabel)}`,
        date: new Date(updatedLabel).getTime(),
        iconClassName:
          "border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]",
      });
    }

    return items;
  });

  const savedItems: RecentActivityItem[] = savedJobs.map((item) => ({
    id: `saved-${item.id}`,
    Icon: BookmarkIcon,
    title: `Saved ${item.company}`,
    subtitle: `${item.title} · ${formatDateLabel(item.savedAt)}`,
    date: new Date(item.savedAt).getTime(),
    iconClassName:
      "border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]",
  }));

  return [...applicationItems, ...savedItems]
    .sort((left, right) => right.date - left.date)
    .slice(0, 6);
}

function RecentActivitySkeleton() {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className="h-8 w-8 animate-pulse rounded-lg bg-[var(--bg-surface-2)]" />
        <div className="mt-1.5 h-6 w-px bg-[var(--border-subtle)]" />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5 pb-3">
        <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--bg-surface-2)]" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--bg-surface-2)]" />
      </div>
    </div>
  );
}

export function RecentActivity({
  applications,
  savedJobs,
  isLoading = false,
}: RecentActivityProps) {
  const activity = buildActivity(applications, savedJobs);

  return (
    <Card className="flex h-full flex-col rounded-2xl p-4 sm:rounded-3xl sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            Recent activity
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Saved roles and pipeline updates
          </p>
        </div>
        <span className="rounded-full bg-[var(--bg-surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
          Latest
        </span>
      </div>

      <div className="mt-4 flex-1 space-y-0.5">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <RecentActivitySkeleton key={index} />
          ))
        ) : activity.length > 0 ? (
          activity.map((item, index) => {
            const Icon = item.Icon;

            return (
              <div key={item.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${item.iconClassName}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  {index < activity.length - 1 ? (
                    <div className="my-1 w-px flex-1 bg-[var(--border-subtle)]" />
                  ) : null}
                </div>
                <div className="min-w-0 pb-3.5">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex h-full min-h-[140px] items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-4 text-center text-xs text-[var(--text-muted)]">
            Activity will appear here once you save roles or update applications.
          </div>
        )}
      </div>
    </Card>
  );
}
