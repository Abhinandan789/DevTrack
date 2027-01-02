"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { UpcomingActions } from "@/components/dashboard/UpcomingActions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ArrowRightIcon,
  AwardIcon,
  BookmarkIcon,
  CalendarIcon,
  SendIcon,
  SparklesIcon,
  TrendingUpIcon,
} from "@/components/ui/icons";
import { useAuth } from "@/hooks/useAuth";
import { getApplicationStatusMeta } from "@/services/applicationService";
import { getSavedJobs, type SavedJob } from "@/services/jobService";

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getGreetingPrefix() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

function DashboardListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-2)] px-3.5 py-3"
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
  const { getUser } = useAuth();
  const user = getUser();
  const firstName = useMemo(() => {
    const raw = user?.name?.trim();
    if (!raw) {
      return "there";
    }
    return raw.split(/\s+/)[0];
  }, [user?.name]);

  const [greeting, setGreeting] = useState("Welcome back");
  useEffect(() => {
    setGreeting(getGreetingPrefix());
  }, []);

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

  const interviewCount = useMemo(
    () => applications.filter((item) => item.status === 1).length,
    [applications],
  );
  const offerCount = useMemo(
    () => applications.filter((item) => item.status === 3).length,
    [applications],
  );

  const applicationStats = useMemo(
    () => [
      {
        label: "Applied",
        value: applications.length,
        note: "tracked roles",
        Icon: SendIcon,
        cardBg: "bg-[var(--tint-blue)] border-[var(--blue-border)]/70",
        iconBg: "bg-[var(--blue)] text-white",
      },
      {
        label: "Interviews",
        value: interviewCount,
        note: interviewCount === 1 ? "active stage" : "active stages",
        Icon: CalendarIcon,
        cardBg: "bg-[var(--tint-amber)] border-[var(--amber-border)]/80",
        iconBg: "bg-[var(--amber-solid)] text-[#111111]",
      },
      {
        label: "Offers",
        value: offerCount,
        note: offerCount === 1 ? "received" : "in pipeline",
        Icon: AwardIcon,
        cardBg: "bg-[var(--tint-emerald)] border-[var(--emerald-border)]/80",
        iconBg: "bg-[var(--emerald-solid)] text-[#052e1e]",
      },
      {
        label: "Saved",
        value: savedJobs.length,
        note: "shortlisted",
        Icon: BookmarkIcon,
        cardBg: "bg-[var(--tint-coral)] border-[var(--accent-border)]/80",
        iconBg: "bg-[var(--accent)] text-white",
      },
    ],
    [applications.length, interviewCount, offerCount, savedJobs.length],
  );

  const statusBreakdown = useMemo(() => {
    const total = applications.length || 1;

    return [
      { status: 0 as const, count: applications.filter((item) => item.status === 0).length },
      { status: 4 as const, count: applications.filter((item) => item.status === 4).length },
      { status: 1 as const, count: applications.filter((item) => item.status === 1).length },
      { status: 3 as const, count: applications.filter((item) => item.status === 3).length },
      { status: 2 as const, count: applications.filter((item) => item.status === 2).length },
    ].map((item) => ({
      ...item,
      width: `${Math.max((item.count / total) * 100, item.count > 0 ? 14 : 0)}%`,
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
      return "Ready to build momentum";
    }
    return `${best.label} led · ${best.count} ${best.count === 1 ? "update" : "updates"}`;
  }, [analyticsDays]);

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      {/* Bold Personalized Greeting Hero */}
      <section className="flex min-w-0 flex-col gap-4 pt-1 sm:flex-row sm:items-end sm:justify-between sm:gap-5 sm:pt-2">
        <div className="min-w-0 space-y-2.5 sm:space-y-3">
          <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-card)] sm:text-xs">
            <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Live
            </span>
            <span className="truncate">
              {isLoading
                ? "Syncing your workspace..."
                : `${applications.length} tracked · ${interviewCount} ${interviewCount === 1 ? "interview" : "interviews"} · ${savedJobs.length} saved`}
            </span>
          </div>

          <h2 className="font-display break-words text-3xl font-extrabold leading-[1.05] tracking-[-0.04em] text-[var(--text-primary)] sm:text-5xl">
            {greeting}, {firstName}
            <span className="text-[var(--accent)]">.</span>
          </h2>

          <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {isLoading
              ? "Pulling your latest shortlist, applications, and interview schedule."
              : interviewCount > 0
                ? `You have ${interviewCount} active ${interviewCount === 1 ? "interview" : "interviews"} and ${savedJobs.length} shortlisted ${savedJobs.length === 1 ? "role" : "roles"} ready to move forward.`
                : "Discover fresh remote tech roles, shortlist the best matches, and keep your streak rolling."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/jobs">
            <Button variant="primary" size="lg">
              Discover jobs
              <ArrowRightIcon className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/applications">
            <Button variant="secondary" size="lg">
              Open board
            </Button>
          </Link>
        </div>
      </section>

      {error ? (
        <Card className="border-[var(--rose-border)] bg-[var(--rose-soft)]">
          <h3 className="text-sm font-semibold text-[var(--rose)]">
            Unable to load dashboard data
          </h3>
          <p className="mt-1 text-xs text-[var(--rose)]">{error}</p>
        </Card>
      ) : null}

      {/* Colorful Bento KPI Tiles */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {applicationStats.map((stat) => {
          const Icon = stat.Icon;

          return (
            <div
              key={stat.label}
              className={`min-w-0 rounded-2xl border p-3.5 transition-transform duration-150 hover:-translate-y-0.5 sm:rounded-3xl sm:p-5 ${stat.cardBg}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm sm:h-10 sm:w-10 sm:rounded-2xl ${stat.iconBg}`}
                >
                  <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </span>
                <span className="truncate text-[10px] font-semibold text-[var(--text-secondary)] sm:text-[11px]">
                  {stat.note}
                </span>
              </div>
              <div className="mt-4 sm:mt-5">
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)] sm:text-xs sm:tracking-[0.12em]">
                  {stat.label}
                </p>
                {isLoading ? (
                  <div className="mt-2 h-8 w-12 animate-pulse rounded-xl bg-[var(--bg-surface)]/70 sm:h-10 sm:w-14" />
                ) : (
                  <p className="font-display mt-0.5 text-3xl font-extrabold tracking-[-0.04em] tabular-nums text-[var(--text-primary)] sm:text-[42px]">
                    {stat.value}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Momentum Chart + Pipeline Funnel */}
      <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Card className="flex flex-col rounded-2xl p-4 sm:rounded-3xl sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
                Weekly momentum
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-muted)]">
                Applications logged across the last 7 days
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              <TrendingUpIcon className="h-3.5 w-3.5" />
              {strongestDay}
            </span>
          </div>

          <div className="mt-5 flex flex-1 items-end gap-1.5 rounded-2xl bg-[var(--bg-surface-2)] px-2.5 pb-3 pt-6 sm:mt-6 sm:gap-3 sm:px-4 sm:pb-4 sm:pt-7">
            {analyticsDays.map((day) => {
              const isPeak = day.count > 0 && day.count === maxDayCount;
              const heightPct =
                day.count > 0 ? Math.max((day.count / maxDayCount) * 100, 22) : 8;

              return (
                <div
                  key={day.label}
                  className="flex h-40 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                    {day.count > 0 ? day.count : ""}
                  </span>
                  <div className="flex w-full max-w-[42px] flex-1 items-end">
                    <div
                      title={`${day.label}: ${day.count}`}
                      className={`w-full rounded-xl transition-all duration-300 ${
                        isPeak
                          ? "bg-[var(--accent)]"
                          : day.count > 0
                            ? "bg-[var(--blue)]"
                            : "bg-[var(--border-subtle)]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-semibold ${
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

        <Card className="flex flex-col rounded-2xl p-4 sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
                Pipeline stages
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-muted)]">
                Where every tracked role sits
              </p>
            </div>
            <Link
              href="/applications"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              Board
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-6 space-y-5">
            {statusBreakdown.map((item) => (
              <div key={item.meta.label}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <span className={`h-2.5 w-2.5 rounded-full ${item.meta.dotColor}`} />
                    {item.meta.label}
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--text-secondary)]">
                    {isLoading
                      ? "…"
                      : `${item.count} ${item.count === 1 ? "role" : "roles"}`}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-[var(--bg-surface-2)]">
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

        <Card className="flex h-full flex-col rounded-2xl p-4 sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                Saved shortlist
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {savedJobs.length} {savedJobs.length === 1 ? "role" : "roles"} ready to review
              </p>
            </div>
            <Link
              href="/saved"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)] hover:opacity-90"
            >
              View all
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-4 flex-1 space-y-2.5">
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
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-surface-2)] px-3.5 py-3 transition hover:bg-[var(--bg-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] shadow-sm">
                        {job.company.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {job.company}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {job.title}
                        </p>
                      </div>
                    </div>
                    {statusMeta ? (
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClassName}`}
                      >
                        {statusMeta.label}
                      </span>
                    ) : (
                      <Link
                        href="/saved"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--cta-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--cta-fg)] transition hover:bg-[var(--cta-hover)]"
                      >
                        Apply
                      </Link>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="flex h-full min-h-[150px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)] px-4 text-center">
                <SparklesIcon className="h-5 w-5 text-[var(--accent)]" />
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  No saved jobs yet
                </p>
                <Link
                  href="/jobs"
                  className="text-xs font-semibold text-[var(--accent)] hover:underline"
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
