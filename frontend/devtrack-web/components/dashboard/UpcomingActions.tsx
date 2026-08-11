"use client";

import { Card } from "@/components/ui/card";
import type { Application } from "@/services/applicationService";
import type { SavedJob } from "@/services/jobService";

type UpcomingAction = {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accentClassName: string;
};

type UpcomingActionsProps = {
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

function buildActions(applications: Application[], savedJobs: SavedJob[]) {
  const appliedJobIds = new Set(applications.map((item) => item.jobId));
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const interviewActions: UpcomingAction[] = applications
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
    )
    .slice(0, 2)
    .map((item) => ({
      id: `interview-${item.id}`,
      icon: "I",
      title: `Prepare for ${item.company}`,
      subtitle: `Interview on ${formatDateLabel(item.interviewDate as string)} · ${item.title}`,
      accentClassName: "bg-blue-50 text-blue-700",
    }));

  const savedActions: UpcomingAction[] = savedJobs
    .filter((item) => !appliedJobIds.has(item.jobId))
    .slice(0, 3)
    .map((item, index) => ({
      id: `saved-${item.id}`,
      icon: index === 0 ? "F" : "S",
      title:
        index === 0
          ? `Follow up on ${item.company}`
          : `Revisit ${item.title}`,
      subtitle: `Saved ${formatDateLabel(item.savedAt)} · ${item.location}`,
      accentClassName: "bg-amber-50 text-amber-700",
    }));

  return [...interviewActions, ...savedActions].slice(0, 4);
}

function UpcomingActionSkeleton() {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/80 px-3 py-3">
      <div className="h-10 w-10 animate-pulse rounded-2xl bg-slate-200" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-200" />
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-slate-200" />
      </div>
    </div>
  );
}

export function UpcomingActions({
  applications,
  savedJobs,
  isLoading = false,
}: UpcomingActionsProps) {
  const actions = buildActions(applications, savedJobs);

  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">Upcoming Actions</h2>
          <p className="text-sm text-slate-400">
            Stay ahead on saved roles and interviews.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
          {isLoading ? "..." : `${actions.length} queued`}
        </span>
      </div>

      <div className="mt-5 space-y-3">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <UpcomingActionSkeleton key={index} />
          ))
        ) : actions.length > 0 ? (
          actions.map((action) => (
            <div
              key={action.id}
              className="flex items-start gap-3 rounded-2xl bg-slate-50/80 px-3 py-3"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-semibold ${action.accentClassName}`}
              >
                {action.icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{action.title}</p>
                <p className="mt-1 text-xs text-slate-400">{action.subtitle}</p>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500">
            Save a role or move an application forward to get smart reminders here.
          </div>
        )}
      </div>
    </Card>
  );
}
