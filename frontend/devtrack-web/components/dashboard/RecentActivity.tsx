"use client";

import { Card } from "@/components/ui/card";
import type { Application } from "@/services/applicationService";
import type { SavedJob } from "@/services/jobService";

type RecentActivityItem = {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  date: number;
  dotClassName: string;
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
        icon: "A",
        title: `Applied to ${item.company}`,
        subtitle: `${item.title} · ${formatDateLabel(item.appliedAt)}`,
        date: baseDate,
        dotClassName: "bg-slate-400",
      },
    ];

    if (item.status === 1) {
      const updatedLabel = item.updatedAt ?? item.appliedAt;
      items.unshift({
        id: `interview-${item.id}`,
        icon: "I",
        title: `Status updated to Interview`,
        subtitle: `${item.company} · ${formatDateLabel(updatedLabel)}`,
        date: new Date(updatedLabel).getTime(),
        dotClassName: "bg-blue-500",
      });
    }

    if (item.status === 3) {
      const updatedLabel = item.updatedAt ?? item.appliedAt;
      items.unshift({
        id: `offer-${item.id}`,
        icon: "O",
        title: `Offer in progress`,
        subtitle: `${item.company} · ${formatDateLabel(updatedLabel)}`,
        date: new Date(updatedLabel).getTime(),
        dotClassName: "bg-emerald-500",
      });
    }

    return items;
  });

  const savedItems: RecentActivityItem[] = savedJobs.map((item) => ({
    id: `saved-${item.id}`,
    icon: "S",
    title: `Saved ${item.company}`,
    subtitle: `${item.title} · ${formatDateLabel(item.savedAt)}`,
    date: new Date(item.savedAt).getTime(),
    dotClassName: "bg-amber-500",
  }));

  return [...applicationItems, ...savedItems]
    .sort((left, right) => right.date - left.date)
    .slice(0, 6);
}

function RecentActivitySkeleton() {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className="h-9 w-9 animate-pulse rounded-2xl bg-slate-200" />
        <div className="mt-2 h-full w-px bg-slate-200" />
      </div>
      <div className="min-w-0 flex-1 space-y-2 pb-3">
        <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-200" />
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-slate-200" />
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
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">Recent Activity</h2>
          <p className="text-sm text-slate-400">
            A quick timeline of saved roles and pipeline changes.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-400">Latest</span>
      </div>

      <div className="mt-5 space-y-1">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <RecentActivitySkeleton key={index} />
          ))
        ) : activity.length > 0 ? (
          activity.map((item, index) => (
            <div key={item.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-2xl text-xs font-semibold text-white ${item.dotClassName}`}
                >
                  {item.icon}
                </div>
                {index < activity.length - 1 ? (
                  <div className="mt-2 h-full w-px bg-slate-200" />
                ) : null}
              </div>
              <div className="min-w-0 pb-3">
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="mt-1 text-xs text-slate-400">{item.subtitle}</p>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500">
            Activity will appear here once you save roles or update applications.
          </div>
        )}
      </div>
    </Card>
  );
}
