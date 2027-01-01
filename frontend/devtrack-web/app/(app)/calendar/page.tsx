"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  InfoIcon,
} from "@/components/ui/icons";
import {
  getApplicationStatusMeta,
  type Application,
} from "@/services/applicationService";
import {
  compareDateOnly,
  formatDateOnly,
  parseDateOnly,
  toIcsDateValue,
} from "@/utils/date";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDaysInMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

function getWeekdayOffset(date: Date) {
  return (new Date(date.getFullYear(), date.getMonth(), 1).getDay() + 6) % 7;
}

function isSameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function escapeIcs(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function buildIcs(applications: Application[]) {
  const interviews = applications.filter(
    (item) => item.status === 1 && toIcsDateValue(item.interviewDate),
  );

  const events = interviews
    .map((item) => {
      const dateValue = toIcsDateValue(item.interviewDate) as string;
      const today =
        new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

      return [
        "BEGIN:VEVENT",
        `UID:${item.id}@devtrack`,
        `DTSTAMP:${today}`,
        `DTSTART;VALUE=DATE:${dateValue}`,
        `SUMMARY:${escapeIcs(`Interview - ${item.company}`)}`,
        `DESCRIPTION:${escapeIcs(`${item.title} interview at ${item.company}`)}`,
        "END:VEVENT",
      ].join("\r\n");
    })
    .join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DevTrack//Interview Calendar//EN",
    "CALSCALE:GREGORIAN",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
}

function downloadIcs(applications: Application[]) {
  const content = buildIcs(applications);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "devtrack-interviews.ics";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function CalendarPage() {
  const { applications, isLoading, error } = useApplications();
  const [visibleMonth, setVisibleMonth] = useState(() => startOfDay(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date | null>(() =>
    startOfDay(new Date()),
  );

  const interviews = useMemo(
    () =>
      applications
        .filter((item) => item.status === 1 && parseDateOnly(item.interviewDate))
        .sort((left, right) => compareDateOnly(left.interviewDate, right.interviewDate)),
    [applications],
  );

  const interviewsByDay = useMemo(() => {
    const map = new Map<string, Application[]>();

    for (const interview of interviews) {
      const date = parseDateOnly(interview.interviewDate);
      if (!date) {
        continue;
      }
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const bucket = map.get(key) ?? [];
      bucket.push(interview);
      map.set(key, bucket);
    }

    return map;
  }, [interviews]);

  const selectedKey = selectedDay
    ? `${selectedDay.getFullYear()}-${selectedDay.getMonth()}-${selectedDay.getDate()}`
    : null;
  const selectedInterviews = selectedKey
    ? (interviewsByDay.get(selectedKey) ?? [])
    : [];

  const daysInMonth = getDaysInMonth(visibleMonth);
  const weekdayOffset = getWeekdayOffset(visibleMonth);
  const monthLabel = `${monthNames[visibleMonth.getMonth()]} ${visibleMonth.getFullYear()}`;
  const today = startOfDay(new Date());

  function moveMonth(delta: number) {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + delta, 1),
    );
  }

  function goToToday() {
    const day = startOfDay(new Date());
    setVisibleMonth(new Date(day.getFullYear(), day.getMonth(), 1));
    setSelectedDay(day);
  }

  const upcoming = useMemo(
    () =>
      interviews
        .filter((item) => {
          const date = parseDateOnly(item.interviewDate);
          return date !== null && date.getTime() >= startOfDay(new Date()).getTime();
        })
        .slice(0, 6),
    [interviews],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-[var(--text-primary)]">
            {monthLabel}
            <span className="text-[var(--amber-solid)]">.</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {isLoading
              ? "Loading interviews..."
              : `${interviews.length} scheduled interview${interviews.length === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              aria-label="Previous month"
              className="rounded-md p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goToToday}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              aria-label="Next month"
              className="rounded-md p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => downloadIcs(applications)}
            disabled={isLoading || interviews.length === 0}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            {isLoading ? "Loading..." : "Export .ics (All day)"}
          </Button>
        </div>
      </div>

      {error ? (
        <Card className="border-[var(--rose-border)] bg-[var(--rose-soft)]">
          <h2 className="text-sm font-semibold text-[var(--rose)]">
            Unable to load your calendar
          </h2>
          <p className="mt-1 text-xs text-[var(--rose)] opacity-90">{error}</p>
        </Card>
      ) : null}

      {!isLoading && applications.length === 0 && !error ? (
        <EmptyState
          icon={<CalendarIcon className="h-5 w-5" />}
          title="No interviews scheduled"
          description="Move an application to Interview with a date and it will appear on this calendar."
          ctaHref="/applications"
          ctaLabel="Open applications"
        />
      ) : null}

      {!isLoading && applications.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          {/* Month Grid */}
          <Card padded={false} className="overflow-hidden rounded-3xl">
            <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]">
              {weekdayLabels.map((day) => (
                <div
                  key={day}
                  className="px-2 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px bg-[var(--border-subtle)]">
              {Array.from({ length: weekdayOffset }).map((_, index) => (
                <div
                  key={`offset-${index}`}
                  className="min-h-[82px] bg-[var(--bg-surface-2)]/50 p-1.5 sm:min-h-[104px]"
                />
              ))}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const date = new Date(
                  visibleMonth.getFullYear(),
                  visibleMonth.getMonth(),
                  day,
                );
                const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                const dayInterviews = interviewsByDay.get(key) ?? [];
                const isSelected =
                  selectedDay !== null && isSameDay(selectedDay, date);
                const isToday = isSameDay(today, date);

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(date)}
                    className={`flex min-h-[72px] min-w-0 flex-col p-1 text-left transition sm:min-h-[104px] sm:p-2 ${
                      isSelected
                        ? "bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent)]"
                        : "bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                          isToday
                            ? "bg-[var(--accent)] text-white"
                            : dayInterviews.length > 0
                              ? "bg-[var(--amber-solid)] text-[#111111]"
                              : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {day}
                      </span>
                      {isToday ? (
                        <span className="hidden rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--accent)] sm:inline">
                          Today
                        </span>
                      ) : null}
                    </div>

                    {dayInterviews.length > 0 ? (
                      <div className="mt-1.5 flex w-full flex-col gap-1">
                        {dayInterviews.slice(0, 2).map((interview) => (
                          <span
                            key={interview.id}
                            className="block truncate rounded border border-[var(--amber-border)] bg-[var(--amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--amber)]"
                          >
                            {interview.company}
                            <span className="hidden font-normal opacity-80 sm:inline">
                              {" "}
                              · All day
                            </span>
                          </span>
                        ))}
                        {dayInterviews.length > 2 ? (
                          <span className="text-[10px] font-semibold text-[var(--amber)]">
                            +{dayInterviews.length - 2} more
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Agenda Panel */}
          <div className="space-y-4">
            <Card>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {selectedDay
                  ? `${monthNames[selectedDay.getMonth()]} ${selectedDay.getDate()}, ${selectedDay.getFullYear()}`
                  : "Select a day"}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {selectedInterviews.length === 0
                  ? "No interviews scheduled on this day."
                  : `${selectedInterviews.length} interview${selectedInterviews.length === 1 ? "" : "s"}`}
              </p>

              {selectedInterviews.length > 0 ? (
                <div className="mt-4 space-y-2.5">
                  {selectedInterviews.map((interview) => {
                    const statusMeta = getApplicationStatusMeta(interview.status);

                    return (
                      <div
                        key={interview.id}
                        className="rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {interview.company}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta.badgeClassName}`}
                          >
                            All day
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {interview.title}
                        </p>
                        <Link
                          href="/applications"
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--amber)] hover:underline"
                        >
                          Open application
                          <ArrowRightIcon className="h-3 w-3" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Upcoming
                </h3>
                <span className="rounded-md border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--amber)]">
                  {upcoming.length} ahead
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {upcoming.length > 0 ? (
                  upcoming.map((interview) => (
                    <Link
                      key={interview.id}
                      href="/applications"
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {interview.company}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {interview.title}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[var(--amber)]">
                        {formatDateOnly(interview.interviewDate, {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </Link>
                  ))
                ) : (
                  <p className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                    Nothing scheduled yet.
                  </p>
                )}
              </div>
            </Card>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)]">
              <InfoIcon className="mt-0.5 h-4 w-4 text-[var(--accent)]" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-primary)]">
                  Timezone-safe dates
                </p>
                <p className="mt-1 leading-5 text-[var(--text-muted)]">
                  Interview dates are stored and exported as date-only{" "}
                  <code className="rounded bg-[var(--bg-surface-2)] px-1 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    VALUE=DATE
                  </code>{" "}
                  events so they never shift across timezones.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
