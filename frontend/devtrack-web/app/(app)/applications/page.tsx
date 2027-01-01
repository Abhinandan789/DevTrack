"use client";

import { useEffect, useMemo, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast-provider";
import {
  applicationStatusOptions,
  deleteApplication,
  getApplicationStatusMeta,
  type Application,
  type ApplicationStatus,
  updateStatus,
} from "@/services/applicationService";
import {
  fetchProfile,
  loadProfile,
  type JobSeekerProfile,
} from "@/services/profileService";
import { sendTestEmail } from "@/services/notificationService";
import { downloadResume, getResumeInfo, type ResumeInfo } from "@/services/resumeService";

const pageSize = 4;
const followUpAfterDays = 7;

function formatAppliedAt(appliedAt: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(appliedAt));
}

function formatInterviewDate(interviewDate: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(interviewDate));
}

function toDateInputValue(value?: string | null) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function daysSince(dateValue: string) {
  const diff = Date.now() - new Date(dateValue).getTime();
  return Math.floor(diff / 86_400_000);
}

function buildFollowUpMailto(application: Application, profile: JobSeekerProfile) {
  const subject = encodeURIComponent(
    `Following up on my application for ${application.title} at ${application.company}`,
  );
  const nameLine = profile.name.trim() ? profile.name.trim() : "me";
  const resumeLine = profile.resume.trim()
    ? `\n\nA quick note on my background:\n${profile.resume.trim()}`
    : "";
  const body = encodeURIComponent(
    `Hi ${application.company} team,\n\nI applied for the ${application.title} role ${daysSince(application.appliedAt)} days ago and wanted to check in on the status of my application. I remain very interested in the opportunity.${resumeLine}\n\nThanks for your time,\n${nameLine}${profile.phone.trim() ? `\n${profile.phone.trim()}` : ""}${profile.email.trim() ? `\n${profile.email.trim()}` : ""}`,
  );

  return `mailto:?subject=${subject}&body=${body}`;
}

function ApplicationSkeletonCard() {
  return (
    <Card className="animate-pulse">
      <div className="space-y-4">
        <div className="h-4 w-24 rounded-full bg-slate-200" />
        <div className="h-7 w-2/3 rounded-full bg-slate-200" />
        <div className="h-4 w-1/2 rounded-full bg-slate-200" />
        <div className="h-20 rounded-[20px] bg-slate-100" />
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="h-11 rounded-xl bg-slate-200" />
          <div className="h-11 rounded-xl bg-slate-200" />
        </div>
      </div>
    </Card>
  );
}

export default function ApplicationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    applications,
    setApplications,
    isLoading: isApplicationsLoading,
    error: applicationsError,
    refreshApplications,
  } = useApplications();
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [localError, setError] = useState("");
  const isLoading = isApplicationsLoading;
  const error = localError || applicationsError;
  const [updatingIds, setUpdatingIds] = useState<string[]>([]);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, ApplicationStatus>>({});
  const [interviewDates, setInterviewDates] = useState<Record<string, string>>({});
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [resumeInfo, setResumeInfo] = useState<ResumeInfo | null>(null);
  const [profile, setProfile] = useState<JobSeekerProfile>(() => loadProfile(user?.id));

  const pipelineStats = useMemo(
    () =>
      applicationStatusOptions.map((option) => ({
        ...option,
        count: applications.filter((item) => item.status === option.value).length,
      })),
    [applications],
  );

  const visibleApplications = useMemo(
    () => applications.slice(0, visibleCount),
    [applications, visibleCount],
  );

  const followUpCount = useMemo(
    () =>
      applications.filter(
        (item) =>
          item.status === 0 && daysSince(item.appliedAt) >= followUpAfterDays,
      ).length,
    [applications],
  );

  async function loadApplications() {
    setError("");

    try {
      const [nextApplications, resume] = await Promise.all([
        refreshApplications(),
        getResumeInfo(),
      ]);
      setResumeInfo(resume);
      setDraftStatuses(
        Object.fromEntries(
          nextApplications.map((application) => [application.id, application.status]),
        ),
      );
      setInterviewDates(
        Object.fromEntries(
          nextApplications.map((application) => [
            application.id,
            toDateInputValue(application.interviewDate),
          ]),
        ),
      );
      setVisibleCount(pageSize);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load applications right now.",
      );
    }
  }

  useEffect(() => {
    void getResumeInfo()
      .then(setResumeInfo)
      .catch(() => {
        // Non-blocking: resume metadata is optional on the applications page.
      });
    void fetchProfile(user?.id)
      .then(setProfile)
      .catch(() => {
        // Non-blocking: fall back to cached profile for follow-up drafts.
      });
  }, [user?.id]);

  useEffect(() => {
    setDraftStatuses(
      Object.fromEntries(
        applications.map((application) => [application.id, application.status]),
      ),
    );
    setInterviewDates(
      Object.fromEntries(
        applications.map((application) => [
          application.id,
          toDateInputValue(application.interviewDate),
        ]),
      ),
    );
  }, [applications]);

  async function handleStatusChange(
    application: Application,
    nextStatus: ApplicationStatus,
  ) {
    setUpdatingIds((current) => [...current, application.id]);

    try {
      const updated = await updateStatus(
        application.id,
        nextStatus,
        nextStatus === 1 ? (interviewDates[application.id] || null) : null,
        application.notes ?? undefined,
      );

      setApplications((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDraftStatuses((current) => ({
        ...current,
        [application.id]: updated.status,
      }));
      setInterviewDates((current) => ({
        ...current,
        [application.id]: toDateInputValue(updated.interviewDate),
      }));
      showToast({
        title: "Application updated",
        description: `${application.title} is now marked as ${getApplicationStatusMeta(nextStatus).label.toLowerCase()}.`,
        variant: "success",
      });
    } catch (updateError) {
      const nextError =
        updateError instanceof Error
          ? updateError.message
          : "Unable to update application status.";

      setError(nextError);
      showToast({
        title: "Update failed",
        description: nextError,
        variant: "error",
      });
    } finally {
      setUpdatingIds((current) => current.filter((id) => id !== application.id));
    }
  }

  async function handleDelete(applicationId: string) {
    setDeletingIds((current) => [...current, applicationId]);

    try {
      await deleteApplication(applicationId);
      setApplications((current) => current.filter((item) => item.id !== applicationId));
      showToast({
        title: "Application deleted",
        description: "The tracking entry was removed.",
        variant: "success",
      });
    } catch (deleteError) {
      const nextError =
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete application.";

      setError(nextError);
      showToast({
        title: "Delete failed",
        description: nextError,
        variant: "error",
      });
    } finally {
      setDeletingIds((current) => current.filter((id) => id !== applicationId));
    }
  }

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-white to-slate-50">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-slate-950">Applications</h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Track each role after you apply externally, update statuses, and keep
              notes in one place.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-500">
            {applications.length} tracked application
            {applications.length === 1 ? "" : "s"}
          </div>
        </div>
      </Card>

      {error ? (
        <Card className="border-red-100 bg-red-50/80">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-red-700">
                Unable to load application data
              </h3>
              <p className="mt-1 text-sm text-red-600">{error}</p>
            </div>
            <Button variant="secondary" onClick={() => void loadApplications()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="border-slate-200 bg-white/70">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Email reminders
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              DevTrack emails you a digest when an interview is within 48 hours
              or an application has had no reply for 7+ days. Send a test email
              to confirm your inbox is wired up.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setIsSendingTest(true);
              void sendTestEmail()
                .then(() =>
                  showToast({
                    title: "Test email sent",
                    description: "Check your inbox — reminders are live.",
                    variant: "success",
                  }),
                )
                .catch((testError: unknown) => {
                  const message =
                    testError instanceof Error
                      ? testError.message
                      : "Unable to send test email.";
                  showToast({
                    title: "Test email failed",
                    description: message,
                    variant: "error",
                  });
                })
                .finally(() => setIsSendingTest(false));
            }}
            disabled={isSendingTest}
          >
            {isSendingTest ? "Sending..." : "Send test email"}
          </Button>
        </div>
      </Card>

      {resumeInfo && !isLoading ? (
        <Card className="border-slate-200 bg-white/70">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-lg">
                📄
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Resume on file
                </h3>
                <p className="mt-0.5 text-sm text-slate-500">
                  {resumeInfo.resumeFileName} · {resumeInfo.resumeContentType}
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                void downloadResume(resumeInfo.resumeFileName)
                  .then(() =>
                    showToast({
                      title: "Download started",
                      description: `${resumeInfo.resumeFileName} is downloading.`,
                      variant: "success",
                    }),
                  )
                  .catch((downloadError: unknown) => {
                    const message =
                      downloadError instanceof Error
                        ? downloadError.message
                        : "Unable to download resume.";
                    showToast({
                      title: "Download failed",
                      description: message,
                      variant: "error",
                    });
                  });
              }}
            >
              Download resume
            </Button>
          </div>
        </Card>
      ) : null}

      {followUpCount > 0 && !isLoading ? (
        <Card className="border-amber-100 bg-amber-50/70">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-amber-800">
                {followUpCount} application{followUpCount === 1 ? "" : "s"} waiting
                for a follow-up
              </h3>
              <p className="mt-1 text-sm text-amber-700">
                {followUpAfterDays}+ days with no reply — a quick nudge keeps you top
                of mind.
              </p>
            </div>
            <Button
              variant="secondary"
              className="border-amber-200 bg-white text-amber-700 hover:bg-amber-100"
              onClick={() =>
                document
                  .getElementById("follow-up-list")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              Review now
            </Button>
          </div>
        </Card>
      ) : null}

      <div id="follow-up-list" className="grid gap-3 lg:grid-cols-[0.9fr_1.65fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-950">
                Pipeline Snapshot
              </h3>
              <p className="text-sm text-slate-400">
                Statuses stay consistent with the dashboard system.
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {pipelineStats.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-4 py-3"
              >
                <span className="text-sm font-medium text-slate-700">
                  {item.label}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-slate-400">{item.count}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.badgeClassName}`}
                  >
                    {item.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          {isLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <ApplicationSkeletonCard key={index} />
              ))}
            </div>
          ) : null}

          {!isLoading && applications.length > 0 ? (
            <>
              <div className="grid gap-3 md:grid-cols-2">
              {visibleApplications.map((application) => {
                const statusMeta = getApplicationStatusMeta(application.status);
                const isUpdating = updatingIds.includes(application.id);
                const isDeleting = deletingIds.includes(application.id);
                const draftStatus = draftStatuses[application.id] ?? application.status;
                const shouldShowInterviewDate = draftStatus === 1;
                const hasPendingChanges =
                  draftStatus !== application.status ||
                  toDateInputValue(application.interviewDate) !==
                    (interviewDates[application.id] ?? "");
                const needsFollowUp =
                  application.status === 0 &&
                  daysSince(application.appliedAt) >= followUpAfterDays;

                return (
                  <Card key={application.id} className="group flex h-full flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusMeta.badgeClassName}`}
                        >
                          {statusMeta.label}
                        </div>
                        <h3 className="mt-3 text-lg font-semibold text-slate-950 transition group-hover:text-blue-700 sm:text-xl">
                          {application.title}
                        </h3>
                        <p className="mt-1 text-sm font-medium text-slate-500">
                          {application.company}
                        </p>
                      </div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-sm font-semibold text-slate-700">
                        {application.company.charAt(0)}
                      </div>
                    </div>

                    <div className="mt-4 flex-1 rounded-[18px] bg-slate-50/85 p-3.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-700">Applied</span>
                        <span className="text-slate-400">
                          {formatAppliedAt(application.appliedAt)}
                        </span>
                      </div>
                      {needsFollowUp ? (
                        <div className="mt-3 rounded-2xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-700">
                          {daysSince(application.appliedAt)} days without a reply
                        </div>
                      ) : null}
                      {application.status === 1 && application.interviewDate ? (
                        <div className="mt-4 flex items-center justify-between text-sm">
                          <span className="font-medium text-slate-700">
                            Interview date
                          </span>
                          <span className="text-blue-600">
                            {formatInterviewDate(application.interviewDate)}
                          </span>
                        </div>
                      ) : null}
                      <p className="mt-4 text-sm leading-6 text-slate-600">
                        {application.notes?.trim()
                          ? application.notes
                          : "No notes yet. Update the status or add notes as the process moves forward."}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3">
                      {needsFollowUp ? (
                        <a
                          href={buildFollowUpMailto(application, profile)}
                          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-700 transition hover:bg-amber-100"
                        >
                          ✉ Follow up now
                        </a>
                      ) : null}
                      {shouldShowInterviewDate ? (
                        <div className="space-y-2">
                          <label
                            htmlFor={`interview-date-${application.id}`}
                            className="text-sm font-medium text-slate-700"
                          >
                            Interview date
                          </label>
                          <input
                            id={`interview-date-${application.id}`}
                            type="date"
                            value={interviewDates[application.id] ?? ""}
                            onChange={(event) =>
                              setInterviewDates((current) => ({
                                ...current,
                                [application.id]: event.target.value,
                              }))
                            }
                            disabled={isUpdating || isDeleting}
                            className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-900 shadow-sm shadow-slate-200/50 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                          />
                        </div>
                      ) : null}
                      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                      <select
                        value={draftStatus}
                        onChange={(event) => {
                          const nextStatus = Number(event.target.value) as ApplicationStatus;
                          setDraftStatuses((current) => ({
                            ...current,
                            [application.id]: nextStatus,
                          }));

                          if (nextStatus !== 1) {
                            setInterviewDates((current) => ({
                              ...current,
                              [application.id]: "",
                            }));
                          }
                        }}
                        disabled={isUpdating || isDeleting}
                        className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-900 shadow-sm shadow-slate-200/50 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                      >
                        {applicationStatusOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>

                      <div className="flex gap-3">
                        <Button
                          variant="secondary"
                          onClick={() =>
                            void handleStatusChange(application, draftStatus)
                          }
                          disabled={isUpdating || isDeleting || !hasPendingChanges}
                        >
                          {isUpdating ? "Saving..." : "Save"}
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => void handleDelete(application.id)}
                          disabled={isDeleting || isUpdating}
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
                        </Button>
                      </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
              </div>

              {applications.length > visibleCount ? (
                <div className="flex justify-center pt-1">
                  <Button
                    variant="secondary"
                    onClick={() => setVisibleCount((current) => current + pageSize)}
                  >
                    Load more applications
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}

          {!isLoading && applications.length === 0 && !error ? (
            <EmptyState
              icon="A"
              title="No applications yet"
              description="Apply from your shortlist to start tracking interviews, offers, and rejections here."
              ctaHref="/saved"
              ctaLabel="Open saved jobs"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
