"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { UpcomingActions } from "@/components/dashboard/UpcomingActions";
import { Card } from "@/components/ui/card";
import {
  ArrowRightIcon,
  AwardIcon,
  BookmarkIcon,
  CalendarIcon,
  SendIcon,
  TrendingUpIcon,
} from "@/components/ui/icons";
import { getApplicationStatusMeta } from "@/services/applicationService";
import { getSavedJobs, type SavedJob } from "@/services/jobService";

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function DashboardListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5"
        >
          <div className="space-y-1.5">
            <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--bg-hover)]" />
            <div className="h-3 w-24 animate-pulse rounded bg-[var(--bg-hover)]" />
          </div>
          <div className="h-5 w-16 animate-pulse rounded-full bg-[var(--bg-hover)]" />
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const {
    applications,
    appliedJobIds,
    applicationsByJobId,
    isLoading: isApplicationsLoading,
    error: applicationsError,
  } = useApplications();
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [isSavedLoading, setIsSavedLoading] = useState(true);
  const [savedError, setSavedError] = useState("");
  const isLoading = isApplicationsLoading || isSavedLoading;
  const error = applicationsError || savedError;

  useEffect(() => {
    async function loadDashboardData() {
      setSavedError("");
      setIsSavedLoading(true);

      try {
        const nextSavedJobs = await getSavedJobs();
        setSavedJobs(nextSavedJobs);
      } catch (loadError) {
        setSavedError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load dashboard data.",
        );
      } finally {
        setIsSavedLoading(false);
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
        label: "Jobs Applied",
        value: appliedCount,
        note: `${Math.min(appliedCount, 7)} tracked`,
        Icon: SendIcon,
        iconClass: "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]",
        noteClass: "text-[var(--accent)] bg-[var(--accent-soft)]",
      },
      {
        label: "Interviews",
        value: interviewCount,
        note: `${interviewCount} active`,
        Icon: CalendarIcon,
        iconClass: "bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]",
        noteClass: "text-[var(--amber)] bg-[var(--amber-soft)]",
      },
      {
        label: "Offers",
        value: offerCount,
        note: `${offerCount} received`,
        Icon: AwardIcon,
        iconClass: "bg-[var(--emerald-soft)] text-[var(--emerald)] border-[var(--emerald-border)]",
        noteClass: "text-[var(--emerald)] bg-[var(--emerald-soft)]",
      },
      {
        label: "Saved Jobs",
        value: savedJobs.length,
        note: "shortlist",
        Icon: BookmarkIcon,
        iconClass: "bg-[var(--bg-surface-2)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
        noteClass: "text-[var(--text-secondary)] bg-[var(--bg-surface-2)]",
      },
    ];
  }, [applications, savedJobs.length]);

  const statusBreakdown = useMemo(() => {
    const total = applications.length || 1;

    return [
      { status: 0 as const, count: applications.filter((item) => item.status === 0).length },
      { status: 1 as const, count: applications.filter((item) => item.status === 1).length },
      { status: 3 as const, count: applications.filter((item) => item.status === 3).length },
      { status: 2 as const, count: applications.filter((item) => item.status === 2).length },
    ].map((item) => ({
      ...item,
      pct: Math.round((item.count / total) * 100),
      width: `${Math.max((item.count / total) * 100, item.count > 0 ? 12 : 0)}%`,
      meta: getApplicationStatusMeta(item.status),
    }));
  }, [applications]);

  const analyticsDays = useMemo(() => {
    const today = startOfDay(new Date());
    const weekdayFmt = new Intl.DateTimeFormat("en", { weekday: "short" });

    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));
      const count = applications.filter((application) => {
        const appliedAt = startOfDay(new Date(application.appliedAt));
        return appliedAt.getTime() === day.getTime();
      }).length;

      return {
        label: weekdayFmt.format(day),
        count,
        isToday: index === 6,
      };
    });
  }, [applications]);

  const maxDayCount = useMemo(
    () => Math.max(...analyticsDays.map((d) => d.count), 1),
    [analyticsDays],
  );

  const strongestDay = useMemo(() => {
    const best = analyticsDays.reduce(
      (acc, cur) => (cur.count > acc.count ? cur : acc),
      analyticsDays[0],
    );
    if (!best || best.count === 0) {
      return "No updates in the last 7 days";
    }
    return `${best.label} led with ${best.count} ${best.count === 1 ? "update" : "updates"}`;
  }, [analyticsDays]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {error ? (
        <Card className="border-[var(--rose-border)] bg-[var(--rose-soft)]">
          <h2 className="text-sm font-semibold text-[var(--rose)]">
            Unable to load dashboard data
          </h2>
          <p className="mt-1 text-xs text-[var(--rose)] opacity-90">{error}</p>
        </Card>
      ) : null}

      {/* 4 KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {applicationStats.map((stat) => {
          const Icon = stat.Icon;

          return (
            <Card key={stat.label} className="flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${stat.iconClass}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${stat.noteClass}`}
                >
                  {stat.note}
                </span>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {stat.label}
                </p>
                {isLoading ? (
                  <div className="mt-1.5 h-8 w-12 animate-pulse rounded bg-[var(--bg-surface-2)]" />
                ) : (
                  <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                    {stat.value}
                  </p>
                )}
              </div>
            </Card>
          );
        })}
      </section>

      {/* Momentum Chart + Pipeline Funnel */}
      <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Card className="flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Application momentum
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Applications logged across the last 7 days
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <TrendingUpIcon className="h-3 w-3 text-[var(--accent)]" />
              {strongestDay}
            </span>
          </div>

          <div className="mt-5 flex flex-1 items-end gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-4 pb-3 pt-6">
            {analyticsDays.map((day) => {
              const heightPct = day.count > 0 ? Math.max((day.count / maxDayCount) * 100, 18) : 6;

              return (
                <div
                  key={day.label}
                  className="flex h-36 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                    {day.count > 0 ? day.count : ""}
                  </span>
                  <div className="flex w-full max-w-[36px] flex-1 items-end">
                    <div
                      title={`${day.label}: ${day.count}`}
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        day.count > 0
                          ? day.isToday
                            ? "bg-[var(--accent)]"
                            : "bg-[var(--accent)]/60 hover:bg-[var(--accent)]"
                          : "bg-[var(--border-subtle)]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      day.isToday
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Pipeline conversion
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Stage distribution across tracked applications
              </p>
            </div>
            <Link
              href="/applications"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open board
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-5 space-y-4">
            {statusBreakdown.map((item) => (
              <div key={item.meta.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <span className={`h-2 w-2 rounded-full ${item.meta.dotColor}`} />
                    {item.meta.label}
                  </span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {isLoading
                      ? "…"
                      : `${item.count} ${item.count === 1 ? "role" : "roles"}`}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface-2)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${item.meta.barColor}`}
                    style={{ width: isLoading ? "0%" : item.width }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Action Queue + Saved Jobs Quick View + Recent Activity */}
      <section className="grid gap-4 lg:grid-cols-3">
        <UpcomingActions
          applications={applications}
          savedJobs={savedJobs}
          appliedJobIds={appliedJobIds}
          isLoading={isLoading}
        />

        <Card className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Saved jobs — quick view
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {savedJobs.length} shortlisted {savedJobs.length === 1 ? "role" : "roles"}
              </p>
            </div>
            <Link
              href="/saved"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              View all
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-4 flex-1 space-y-2">
            {isLoading ? (
              <DashboardListSkeleton count={4} />
            ) : savedJobs.slice(0, 4).length > 0 ? (
              savedJobs.slice(0, 4).map((job) => {
                const application = applicationsByJobId.get(job.jobId);
                const statusMeta = application
                  ? getApplicationStatusMeta(application.status)
                  : null;

                return (
                  <div
                    key={job.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {job.company}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {job.title}
                      </p>
                    </div>
                    {statusMeta ? (
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClassName}`}
                      >
                        {statusMeta.label}
                      </span>
                    ) : (
                      <Link
                        href="/saved"
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        Apply
                        <ArrowRightIcon className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="flex h-full min-h-[140px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-4 text-center">
                <p className="text-xs text-[var(--text-muted)]">No saved jobs yet</p>
                <Link
                  href="/jobs"
                  className="text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Discover roles →
                </Link>
              </div>
            )}
          </div>
        </Card>

        <RecentActivity
          applications={applications}
          savedJobs={savedJobs}
          isLoading={isLoading}
        />
      </section>
    </div>
  );
}
