"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  getApplications,
  getApplicationStatusMeta,
  type Application,
} from "@/services/applicationService";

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

function formatInterviewTime(value?: string | null) {
  if (!value) {
    return "All day";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "All day";
  }

  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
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
    (item) => item.status === 1 && item.interviewDate,
  );

  const events = interviews
    .map((item) => {
      const date = new Date(item.interviewDate as string);
      const stamp = date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
      const today = new Date()
        .toISOString()
        .replace(/[-:]/g, "")
        .split(".")[0] + "Z";

      return [
        "BEGIN:VEVENT",
        `UID:${item.id}@devtrack`,
        `DTSTAMP:${today}`,
        `DTSTART:${stamp}`,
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
  const [applications, setApplications] = useState<Application[]>([]);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfDay(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date | null>(() => startOfDay(new Date()));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadCalendar() {
      setError("");

      try {
        const nextApplications = await getApplications();
        setApplications(nextApplications);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load your interview calendar.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    void loadCalendar();
  }, []);

  const interviews = useMemo(
    () =>
      applications
        .filter((item) => item.status === 1 && item.interviewDate)
        .sort(
          (left, right) =>
            new Date(left.interviewDate ?? 0).getTime() -
            new Date(right.interviewDate ?? 0).getTime(),
        ),
    [applications],
  );

  const interviewsByDay = useMemo(() => {
    const map = new Map<string, Application[]>();

    for (const interview of interviews) {
      const date = startOfDay(new Date(interview.interviewDate as string));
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
          const date = startOfDay(new Date(item.interviewDate as string));
          return date.getTime() >= startOfDay(new Date()).getTime();
        })
        .slice(0, 6),
    [interviews],
  );

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-white via-white to-blue-50/70">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-blue-500">
              Interview calendar
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
              Every interview, one month at a time.
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Interviews appear automatically when you mark an application as
              Interview. Export them to your own calendar with one click.
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => downloadIcs(applications)}
            disabled={interviews.length === 0}
          >
            Export to .ics
          </Button>
        </div>
      </Card>

      {error ? (
        <Card className="border-red-100 bg-red-50/80">
          <h2 className="text-lg font-semibold text-red-700">
            Unable to load your calendar
          </h2>
          <p className="mt-2 text-sm text-red-600">{error}</p>
        </Card>
      ) : null}

      {!isLoading && applications.length === 0 && !error ? (
        <EmptyState
          icon="C"
          title="No interviews scheduled"
          description="Move an application to Interview with a date and it will appear on this calendar."
          ctaHref="/applications"
          ctaLabel="Open applications"
        />
      ) : null}

      {!isLoading && applications.length > 0 ? (
        <>
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-950">{monthLabel}</h3>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => moveMonth(-1)}
                  aria-label="Previous month"
                  title="Previous month"
                >
                  ←
                </Button>
                <Button variant="secondary" onClick={goToToday}>
                  Today
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => moveMonth(1)}
                  aria-label="Next month"
                  title="Next month"
                >
                  →
                </Button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-7 gap-2 text-center text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
              {weekdayLabels.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-7 gap-2">
              {Array.from({ length: weekdayOffset }).map((_, index) => (
                <div key={`offset-${index}`} className="min-h-[72px] rounded-2xl bg-slate-50/40" />
              ))}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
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
                    className={`min-h-[72px] rounded-2xl border p-2 text-left transition ${
                      isSelected
                        ? "border-blue-300 bg-blue-50 ring-4 ring-blue-100"
                        : "border-slate-100 bg-white hover:border-blue-200 hover:bg-blue-50/40"
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                        isToday
                          ? "bg-blue-600 text-white"
                          : dayInterviews.length > 0
                            ? "bg-blue-100 text-blue-700"
                            : "text-slate-500"
                      }`}
                    >
                      {day}
                    </span>
                    {dayInterviews.length > 0 ? (
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {dayInterviews.slice(0, 2).map((interview) => (
                          <span
                            key={interview.id}
                            className="block w-full truncate rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700"
                          >
                            {interview.company}
                          </span>
                        ))}
                        {dayInterviews.length > 2 ? (
                          <span className="text-[10px] font-semibold text-blue-600">
                            +{dayInterviews.length - 2} more
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <h3 className="text-lg font-semibold text-slate-950">
                {selectedDay
                  ? `${monthNames[selectedDay.getMonth()]} ${selectedDay.getDate()}, ${selectedDay.getFullYear()}`
                  : "Select a day"}
              </h3>
              <p className="text-sm text-slate-400">
                {selectedInterviews.length === 0
                  ? "No interviews on this day."
                  : `${selectedInterviews.length} interview${selectedInterviews.length === 1 ? "" : "s"} scheduled.`}
              </p>

              {selectedInterviews.length > 0 ? (
                <div className="mt-5 space-y-3">
                  {selectedInterviews.map((interview) => {
                    const statusMeta = getApplicationStatusMeta(interview.status);

                    return (
                      <div
                        key={interview.id}
                        className="rounded-2xl bg-slate-50/80 px-4 py-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-900">
                            {interview.company}
                          </p>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusMeta.badgeClassName}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {interview.title}
                        </p>
                        <p className="mt-2 text-xs font-medium text-blue-600">
                          {formatInterviewTime(interview.interviewDate)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-950">Upcoming</h3>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  {upcoming.length} ahead
                </span>
              </div>
              <p className="text-sm text-slate-400">Next interviews on the horizon.</p>

              <div className="mt-5 space-y-3">
                {upcoming.length > 0 ? (
                  upcoming.map((interview) => (
                    <div
                      key={interview.id}
                      className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {interview.company}
                        </p>
                        <p className="text-xs text-slate-400">{interview.title}</p>
                      </div>
                      <span className="text-xs font-medium text-blue-600">
                        {new Intl.DateTimeFormat("en", {
                          month: "short",
                          day: "numeric",
                        }).format(new Date(interview.interviewDate as string))}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500">
                    Nothing scheduled yet — go apply to something great.
                  </div>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
