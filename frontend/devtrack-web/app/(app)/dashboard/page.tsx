"use client";

import { useEffect, useMemo, useState } from "react";

import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { UpcomingActions } from "@/components/dashboard/UpcomingActions";
import { Card } from "@/components/ui/card";
import {
  getApplications,
  getApplicationStatusMeta,
  type Application,
} from "@/services/applicationService";
import { getSavedJobs, type SavedJob } from "@/services/jobService";

const statStyles = [
  {
    label: "Jobs Applied",
    icon: "A",
    tint: "from-blue-50 to-white",
    badgeClassName: "bg-blue-50 text-blue-600",
  },
  {
    label: "Interviews Scheduled",
    icon: "I",
    tint: "from-amber-50 to-white",
    badgeClassName: "bg-amber-50 text-amber-600",
  },
  {
    label: "Offers Received",
    icon: "O",
    tint: "from-emerald-50 to-white",
    badgeClassName: "bg-emerald-50 text-emerald-600",
  },
  {
    label: "Saved Jobs",
    icon: "S",
    tint: "from-indigo-50 to-white",
    badgeClassName: "bg-indigo-50 text-indigo-600",
  },
];

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatAppliedAt(appliedAt: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(appliedAt));
}

function formatInterviewDate(interviewDate: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(interviewDate));
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDaysInMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

function getWeekdayOffset(date: Date) {
  return (new Date(date.getFullYear(), date.getMonth(), 1).getDay() + 6) % 7;
}

function DashboardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-5 space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
        >
          <div className="space-y-2">
            <div className="h-4 w-32 animate-pulse rounded-full bg-slate-200" />
            <div className="h-3 w-24 animate-pulse rounded-full bg-slate-200" />
          </div>
          <div className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

function DashboardMetricSkeleton() {
  return (
    <div className="space-y-2">
      <div className="h-3 w-24 animate-pulse rounded-full bg-slate-200" />
      <div className="h-10 w-16 animate-pulse rounded-full bg-slate-200" />
    </div>
  );
}

function FunnelStat({
  label,
  value,
  detail,
  dotClassName,
}: {
  label: string;
  value: number;
  detail?: string;
  dotClassName: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-50/80 px-3 py-3">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${dotClassName}`} />
        <span className="text-xs font-medium text-slate-500">{label}</span>
      </div>
      <p className="mt-1.5 text-xl font-semibold text-slate-900">{value}</p>
      {detail ? (
        <p className="mt-0.5 text-[11px] text-slate-400">{detail}</p>
      ) : null}
    </div>
  );
}

function buildStatusBreakdownSkeleton() {
  return [
    getApplicationStatusMeta(0),
    getApplicationStatusMeta(1),
    getApplicationStatusMeta(3),
    getApplicationStatusMeta(2),
  ].map((meta, index) => ({
    meta: { ...meta, barClassName: "bg-slate-200" },
    count: 0,
    width: `${58 - index * 10}%`,
  }));
}

export default function DashboardPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboardData() {
      setError("");
      setIsLoading(true);

      try {
        const [nextApplications, nextSavedJobs] = await Promise.all([
          getApplications(),
          getSavedJobs(),
        ]);

        setApplications(nextApplications);
        setSavedJobs(nextSavedJobs);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load dashboard data.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    void loadDashboardData();
  }, []);

  const applicationStats = useMemo(() => {
    const appliedCount = applications.length;
    const interviewCount = applications.filter((item) => item.status === 1).length;
    const offerCount = applications.filter((item) => item.status === 3).length;

    return [
      {
        ...statStyles[0],
        value: appliedCount,
        note: `${Math.min(appliedCount, 7)} this week`,
      },
      {
        ...statStyles[1],
        value: interviewCount,
        note: `${interviewCount} active`,
      },
      {
        ...statStyles[2],
        value: offerCount,
        note: `${offerCount} in pipeline`,
      },
      {
        ...statStyles[3],
        value: savedJobs.length,
        note: `${savedJobs.length} shortlisted`,
      },
    ];
  }, [applications, savedJobs.length]);

  const recentApplications = useMemo(
    () =>
      [...applications]
        .sort(
          (left, right) =>
            new Date(right.appliedAt).getTime() - new Date(left.appliedAt).getTime(),
        )
        .slice(0, 5),
    [applications],
  );

  const statusBreakdown = useMemo(() => {
    const total = applications.length || 1;

    return [
      { status: 0 as const, count: applications.filter((item) => item.status === 0).length },
      { status: 1 as const, count: applications.filter((item) => item.status === 1).length },
      { status: 3 as const, count: applications.filter((item) => item.status === 3).length },
      { status: 2 as const, count: applications.filter((item) => item.status === 2).length },
    ].map((item) => ({
      ...item,
      width: `${Math.max((item.count / total) * 100, item.count > 0 ? 18 : 0)}%`,
      meta: getApplicationStatusMeta(item.status),
    }));
  }, [applications]);

  const analyticsPoints = useMemo(() => {
    const today = startOfDay(new Date());
    const dailyCounts = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));

      return applications.filter((application) => {
        const appliedAt = startOfDay(new Date(application.appliedAt));
        return appliedAt.getTime() === day.getTime();
      }).length;
    });

    return dailyCounts;
  }, [applications]);

  const upcomingInterviews = useMemo(() => {
    const startOfToday = startOfDay(new Date());

    return applications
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
      .slice(0, 3);
  }, [applications]);

  const interviewDays = useMemo(() => {
    const today = new Date();

    return new Set(
      applications
        .filter((item) => item.status === 1 && item.interviewDate)
        .map((item) => new Date(item.interviewDate as string))
        .filter(
          (date) =>
            date.getFullYear() === today.getFullYear() &&
            date.getMonth() === today.getMonth(),
        )
        .map((date) => date.getDate()),
    );
  }, [applications]);

  const currentMonth = useMemo(() => new Date(), []);
  const daysInMonth = getDaysInMonth(currentMonth);
  const weekdayOffset = getWeekdayOffset(currentMonth);

  const strongestDay = useMemo(() => {
    const maxCount = Math.max(...analyticsPoints, 0);
    const index = analyticsPoints.findIndex((value) => value === maxCount);

    if (index < 0 || maxCount === 0) {
      return "No standout day yet";
    }

    return `${weekdayLabels[index]} led with ${maxCount} update${maxCount === 1 ? "" : "s"}`;
  }, [analyticsPoints]);

  const funnel = useMemo(() => {
    const total = applications.length;
    const interviewed = applications.filter((item) => item.status === 1).length;
    const offered = applications.filter((item) => item.status === 3).length;
    const rejected = applications.filter((item) => item.status === 2).length;

    const toInterview = total > 0 ? Math.round((interviewed / total) * 100) : 0;
    const toOffer = interviewed > 0 ? Math.round((offered / interviewed) * 100) : 0;

    return {
      total,
      interviewed,
      offered,
      rejected,
      toInterview,
      toOffer,
      stillOpen: Math.max(0, total - interviewed - offered - rejected),
      interviewWidth: total > 0 ? (interviewed / total) * 100 : 0,
      offerWidth: total > 0 ? (offered / total) * 100 : 0,
      rejectedWidth: total > 0 ? (rejected / total) * 100 : 0,
    };
  }, [applications]);

  return (
    <div className="space-y-5">
      {error ? (
        <Card className="border-red-100 bg-red-50/80">
          <h2 className="text-lg font-semibold text-red-700">
            Unable to load dashboard data
          </h2>
          <p className="mt-2 text-sm text-red-600">{error}</p>
        </Card>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {applicationStats.map((stat) => (
          <Card
            key={stat.label}
            className={`min-h-[148px] bg-gradient-to-br ${stat.tint}`}
          >
            <div className="flex h-full flex-col justify-between">
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-sm font-semibold text-slate-700 shadow-sm">
                  {stat.icon}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${stat.badgeClassName}`}
                >
                  {stat.note}
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                  {stat.label}
                </p>
                {isLoading ? (
                  <DashboardMetricSkeleton />
                ) : (
                  <p className="text-4xl font-semibold text-slate-950">
                    {stat.value}
                  </p>
                )}
              </div>
            </div>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-[1.35fr_1fr_0.95fr]">
        <Card className="min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Recent Applications
              </h2>
              <p className="text-sm text-slate-400">
                Latest roles you have moved forward.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-400">Latest 5</span>
          </div>
          <div className="mt-5 space-y-3">
            {isLoading ? (
              <DashboardListSkeleton count={4} />
            ) : recentApplications.length > 0 ? (
              recentApplications.map((application) => {
                const statusMeta = getApplicationStatusMeta(application.status);

                return (
                  <div
                    key={application.id}
                    className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {application.title}
                      </p>
                      <p className="text-xs text-slate-400">{application.company}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusMeta.badgeClassName}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatAppliedAt(application.appliedAt)}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex min-h-[220px] items-center justify-center rounded-2xl bg-slate-50/80 px-4 py-12 text-center text-sm text-slate-500">
                No applications yet
              </div>
            )}
          </div>
        </Card>

        <Card className="min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Interview Calendar
              </h2>
              <p className="text-sm text-slate-400">Upcoming interview focus</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
              {upcomingInterviews.length} upcoming
            </span>
          </div>
          <div className="mt-5 grid grid-cols-7 gap-2 text-center text-xs text-slate-400">
            {["M", "T", "W", "T", "F", "S", "S"].map((day) => (
              <span key={day}>{day}</span>
            ))}
            {Array.from({ length: weekdayOffset }).map((_, index) => (
              <div key={`offset-${index}`} className="h-9" />
            ))}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const day = index + 1;
              const isHighlighted = interviewDays.has(day);

              return (
                <div
                  key={day}
                  className={`flex h-9 items-center justify-center rounded-xl ${
                    isHighlighted
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-500"
                  }`}
                >
                  {day}
                </div>
              );
            })}
          </div>
          <div className="mt-5 space-y-3">
            {isLoading ? (
              <DashboardListSkeleton count={3} />
            ) : upcomingInterviews.length > 0 ? (
              upcomingInterviews.map((application) => (
                <div
                  key={application.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {application.company}
                    </p>
                    <p className="text-xs text-slate-400">{application.title}</p>
                  </div>
                  <span className="text-xs font-medium text-blue-600">
                    {formatInterviewDate(application.interviewDate as string)}
                  </span>
                </div>
              ))
            ) : (
              <div className="flex min-h-[96px] items-center justify-center rounded-2xl bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500">
                No interviews scheduled
              </div>
            )}
          </div>
        </Card>

        <Card className="min-w-0 lg:col-span-2 2xl:col-span-1">
          <h2 className="text-lg font-semibold text-slate-950">Status Breakdown</h2>
          <p className="text-sm text-slate-400">How the pipeline is moving.</p>
          <div className="mt-6 space-y-4">
            {(isLoading ? buildStatusBreakdownSkeleton() : statusBreakdown).map((item) => (
              <div key={item.meta.label}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{item.meta.label}</span>
                  <span className="text-slate-400">{item.count}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100">
                  <div
                    className={`h-2.5 rounded-full ${item.meta.barClassName}`}
                    style={{ width: item.width }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-[1.45fr_1.9fr]">
        <Card className="min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Applications Analytics
              </h2>
              <p className="text-sm text-slate-400">
                Jobs applied and momentum across the last 7 days.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-[22px] bg-slate-50/80 p-4">
            <div className="relative h-56 overflow-hidden rounded-[18px] bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(241,245,249,0.85))]">
              <div className="absolute inset-x-0 top-8 border-t border-dashed border-slate-200" />
              <div className="absolute inset-x-0 top-20 border-t border-dashed border-slate-200" />
              <div className="absolute inset-x-0 top-32 border-t border-dashed border-slate-200" />
              <div className="absolute inset-x-0 top-44 border-t border-dashed border-slate-200" />
              <div className="absolute inset-0 flex items-end gap-4 px-5 pb-5">
                {analyticsPoints.map((count, index) => (
                  <div
                    key={weekdayLabels[index]}
                    className="flex h-full flex-1 flex-col justify-end gap-2"
                  >
                    <div
                      className={`rounded-full ${
                        index % 2 === 0 ? "bg-blue-500" : "bg-indigo-300"
                      }`}
                      style={{ height: `${Math.max(count * 22, count > 0 ? 30 : 12)}px` }}
                    />
                    <span className="text-center text-[10px] text-slate-400">
                      {weekdayLabels[index]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <UpcomingActions
            applications={applications}
            savedJobs={savedJobs}
            isLoading={isLoading}
          />

          <RecentActivity
            applications={applications}
            savedJobs={savedJobs}
            isLoading={isLoading}
          />

          <Card className="min-w-0 h-full">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">Saved Jobs</h2>
                <p className="text-sm text-slate-400">Quick view</p>
              </div>
              <span className="text-xs font-medium text-blue-600">
                {savedJobs.length} total
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {isLoading ? (
                <DashboardListSkeleton count={3} />
              ) : savedJobs.slice(0, 3).length > 0 ? (
                savedJobs.slice(0, 3).map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {job.company}
                      </p>
                      <p className="text-xs text-slate-400">{job.title}</p>
                    </div>
                    <span className="text-xs font-medium text-blue-600">Apply</span>
                  </div>
                ))
              ) : (
                <div className="flex min-h-[96px] items-center justify-center rounded-2xl bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500">
                  No saved jobs yet
                </div>
              )}
            </div>
          </Card>

          <Card className="min-w-0 h-full">
            <h2 className="text-base font-semibold text-slate-950">Weekly Progress</h2>
            <p className="text-sm text-slate-400">
              {applications.length} tracked actions this week
            </p>
            <div className="mt-5 flex items-end gap-3">
              {analyticsPoints.map((count, index) => (
                <div
                  key={weekdayLabels[index]}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <div
                    className={`w-full rounded-full ${
                      index % 2 === 0 ? "bg-blue-500" : "bg-indigo-300"
                    }`}
                    style={{ height: `${Math.max(count * 18, count > 0 ? 26 : 12)}px` }}
                  />
                  <span className="text-[10px] text-slate-400">
                    {weekdayLabels[index].charAt(0)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-[1fr_1.3fr_1.7fr]">
        <Card className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            O
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {applications.length === 0
                ? "No applications yet for this week."
                : `${applications.length} application updates tracked this week.`}
            </h2>
            <p className="text-sm text-slate-400">
              Use saved jobs to build a shortlist and keep momentum visible.
            </p>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Application Funnel
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                How roles move through your pipeline.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
              {funnel.total} tracked
            </span>
          </div>

          {funnel.total === 0 ? (
            <div className="mt-5 rounded-2xl bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500">
              Apply to roles to start tracking conversion here.
            </div>
          ) : (
            <>
              <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${funnel.interviewWidth}%` }}
                />
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${funnel.offerWidth}%` }}
                />
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${funnel.rejectedWidth}%` }}
                />
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <FunnelStat
                  label="Applied"
                  value={funnel.total}
                  dotClassName="bg-blue-500"
                />
                <FunnelStat
                  label="Interview"
                  value={funnel.interviewed}
                  detail={`${funnel.toInterview}% of applied`}
                  dotClassName="bg-amber-500"
                />
                <FunnelStat
                  label="Offer"
                  value={funnel.offered}
                  detail={`${funnel.toOffer}% of interviews`}
                  dotClassName="bg-emerald-500"
                />
                <FunnelStat
                  label="Rejected"
                  value={funnel.rejected}
                  dotClassName="bg-rose-500"
                />
              </div>

              <p className="mt-4 text-xs text-slate-400">
                {funnel.interviewed > 0
                  ? `${funnel.interviewed} of ${funnel.total} roles reached an interview — ${funnel.toInterview}% conversion, ${funnel.toOffer}% of interviews became offers.`
                  : `${funnel.total} roles applied, ${funnel.stillOpen} still in progress. Move one to Interview to start building the funnel.`}
              </p>
            </>
          )}
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Momentum Breakdown
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                A compact snapshot of your weekly pace.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
              {strongestDay}
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {isLoading
              ? Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-14 animate-pulse rounded-2xl bg-slate-200"
                  />
                ))
              : analyticsPoints.map((count, index) => (
                  <div
                    key={weekdayLabels[index]}
                    className="rounded-2xl bg-slate-50 px-3 py-3 text-center"
                  >
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
                      {weekdayLabels[index]}
                    </p>
                    <p className="mt-2 text-xl font-semibold text-slate-900">{count}</p>
                    <p className="text-xs text-slate-400">
                      {count === 1 ? "update" : "updates"}
                    </p>
                  </div>
                ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
