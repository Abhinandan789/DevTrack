"use client";

import { useEffect, useMemo, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { AddApplicationModal } from "@/components/applications/add-application-modal";
import { CsvImportModal } from "@/components/applications/csv-import-modal";
import { EmlImportModal } from "@/components/applications/eml-import-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CalendarIcon,
  CloseIcon,
  DownloadIcon,
  FileTextIcon,
  KanbanIcon,
  LayersIcon,
  MailIcon,
  PlusIcon,
  TableIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast-provider";
import { useAuth } from "@/hooks/useAuth";
import {
  applicationStatusOptions,
  deleteApplication,
  getApplicationHistory,
  getApplicationStatusMeta,
  type Application,
  type ApplicationHistoryEntry,
  type ApplicationStatus,
  updateStatus,
} from "@/services/applicationService";
import { sendTestEmail } from "@/services/notificationService";
import {
  fetchProfile,
  loadProfile,
  type JobSeekerProfile,
} from "@/services/profileService";
import {
  downloadResume,
  getResumeInfo,
  type ResumeInfo,
} from "@/services/resumeService";
import { downloadApplicationsCsv } from "@/utils/csv";
import { formatDateOnly, toDateOnlyInput } from "@/utils/date";

const followUpAfterDays = 7;
const boardColumns: ApplicationStatus[] = [0, 4, 1, 3, 2];

function formatAppliedAt(appliedAt: string) {
  return formatDateOnly(appliedAt) || new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(appliedAt));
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

export default function ApplicationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    applications,
    setApplications,
    isLoading,
    error: applicationsError,
    refreshApplications,
  } = useApplications();

  const [viewMode, setViewMode] = useState<"table" | "board">("table");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<ApplicationStatus | null>(null);

  const [localError, setError] = useState("");
  const error = localError || applicationsError;
  const [updatingIds, setUpdatingIds] = useState<string[]>([]);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [draftStatus, setDraftStatus] = useState<ApplicationStatus>(0);
  const [draftInterviewDate, setDraftInterviewDate] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [resumeInfo, setResumeInfo] = useState<ResumeInfo | null>(null);
  const [profile, setProfile] = useState<JobSeekerProfile>(() => loadProfile(user?.id));
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [isEmlOpen, setIsEmlOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<ApplicationHistoryEntry[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const selectedApplication = useMemo(
    () => applications.find((item) => item.id === selectedId) ?? null,
    [applications, selectedId],
  );

  // Sync draft drawer inputs and load status history timeline when selection changes.
  useEffect(() => {
    if (!selectedApplication) {
      setHistoryEntries([]);
      return;
    }
    setDraftStatus(selectedApplication.status);
    setDraftInterviewDate(toDateOnlyInput(selectedApplication.interviewDate));
    setDraftNotes(selectedApplication.notes ?? "");

    let cancelled = false;
    setIsHistoryLoading(true);
    void getApplicationHistory(selectedApplication.id)
      .then((entries) => {
        if (!cancelled) {
          setHistoryEntries(entries);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHistoryEntries([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedApplication, historyRefreshKey]);

  // Pre-select first application on desktop table load if none selected.
  useEffect(() => {
    if (!selectedId && applications.length > 0 && viewMode === "table") {
      if (typeof window !== "undefined" && window.innerWidth >= 1280) {
        setSelectedId(applications[0].id);
      }
    }
  }, [applications, selectedId, viewMode]);

  useEffect(() => {
    void getResumeInfo()
      .then(setResumeInfo)
      .catch(() => {
        // Optional metadata.
      });
    void fetchProfile(user?.id)
      .then(setProfile)
      .catch(() => {
        // Fallback to cached profile.
      });
  }, [user?.id]);

  const filteredApplications = useMemo(() => {
    if (statusFilter === "all") {
      return applications;
    }
    return applications.filter((item) => item.status === statusFilter);
  }, [applications, statusFilter]);

  const pipelineStats = useMemo(
    () =>
      applicationStatusOptions.map((option) => ({
        ...option,
        count: applications.filter((item) => item.status === option.value).length,
      })),
    [applications],
  );

  const followUpCount = useMemo(
    () =>
      applications.filter(
        (item) =>
          item.status === 0 && daysSince(item.appliedAt) >= followUpAfterDays,
      ).length,
    [applications],
  );

  const hasPendingChanges = useMemo(() => {
    if (!selectedApplication) {
      return false;
    }
    return (
      draftStatus !== selectedApplication.status ||
      toDateOnlyInput(selectedApplication.interviewDate) !== draftInterviewDate ||
      (selectedApplication.notes ?? "") !== draftNotes
    );
  }, [draftInterviewDate, draftNotes, draftStatus, selectedApplication]);

  async function handleRetry() {
    setError("");
    try {
      const [, resume] = await Promise.all([refreshApplications(), getResumeInfo()]);
      setResumeInfo(resume);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load applications right now.",
      );
    }
  }

  async function persistApplicationUpdate(
    application: Application,
    nextStatus: ApplicationStatus,
    nextInterviewDate: string | null,
    nextNotes: string | null,
  ) {
    setUpdatingIds((current) => [...current, application.id]);

    try {
      const updated = await updateStatus(
        application.id,
        nextStatus,
        nextStatus === 1 ? nextInterviewDate || null : null,
        nextNotes ?? undefined,
      );

      setApplications((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setHistoryRefreshKey((k) => k + 1);
      showToast({
        title: "Application updated",
        description: `${application.company} moved to ${getApplicationStatusMeta(nextStatus).label}.`,
        variant: "success",
      });
    } catch (updateError) {
      const nextError =
        updateError instanceof Error
          ? updateError.message
          : "Unable to update application.";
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
      if (selectedId === applicationId) {
        setSelectedId(null);
      }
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

  function handleSendTestEmail() {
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
  }

  function handleDrop(targetStatus: ApplicationStatus) {
    setDropColumn(null);
    if (!draggedId) {
      return;
    }
    const app = applications.find((item) => item.id === draggedId);
    setDraggedId(null);
    if (!app || app.status === targetStatus) {
      return;
    }
    void persistApplicationUpdate(
      app,
      targetStatus,
      targetStatus === 1 ? toDateOnlyInput(app.interviewDate) || null : null,
      app.notes ?? null,
    );
  }

  function renderDrawer(app: Application) {
    const isUpdating = updatingIds.includes(app.id);
    const isDeleting = deletingIds.includes(app.id);
    const needsFollowUp =
      app.status === 0 && daysSince(app.appliedAt) >= followUpAfterDays;

    return (
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-sm font-semibold text-[var(--text-primary)]">
                {app.company.charAt(0)}
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {app.company}
                </h3>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {app.title}
                </p>
              </div>
            </div>
            <p className="mt-2.5 text-[11px] text-[var(--text-muted)]">
              Applied {formatAppliedAt(app.appliedAt)} · {daysSince(app.appliedAt)}d ago
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            aria-label="Close detail drawer"
            className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {needsFollowUp ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)] p-3">
              <div>
                <p className="text-xs font-semibold text-[var(--amber)]">
                  Follow-up due
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {daysSince(app.appliedAt)} days without a reply
                </p>
              </div>
              <a
                href={buildFollowUpMailto(app, profile)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--amber-border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--amber)] transition hover:opacity-90"
              >
                <MailIcon className="h-3.5 w-3.5" />
                Nudge
              </a>
            </div>
          ) : null}

          {/* Stage chips */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Stage
            </p>
            <div className="grid grid-cols-2 gap-2">
              {applicationStatusOptions.map((option) => {
                const isSelected = draftStatus === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isUpdating || isDeleting}
                    onClick={() => {
                      setDraftStatus(option.value);
                      if (option.value !== 1) {
                        setDraftInterviewDate("");
                      }
                    }}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${option.dotColor}`} />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interview date (date-only All day) */}
          {draftStatus === 1 ? (
            <div>
              <label
                htmlFor="drawer-interview-date"
                className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-[var(--amber)]" />
                  Interview date
                </span>
                <span className="rounded bg-[var(--amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-[var(--amber)]">
                  All day
                </span>
              </label>
              <input
                id="drawer-interview-date"
                type="date"
                value={draftInterviewDate}
                onChange={(event) => setDraftInterviewDate(event.target.value)}
                disabled={isUpdating || isDeleting}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
              />
            </div>
          ) : null}

          {/* Notes */}
          <div>
            <label
              htmlFor="drawer-notes"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Notes
            </label>
            <textarea
              id="drawer-notes"
              rows={5}
              value={draftNotes}
              onChange={(event) => setDraftNotes(event.target.value)}
              disabled={isUpdating || isDeleting}
              placeholder="Interviewer names, prep topics, follow-up dates..."
              className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs leading-5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
            />
          </div>

          {/* Status history timeline */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Status timeline
            </p>
            {isHistoryLoading ? (
              <div className="space-y-2">
                <div className="h-8 animate-pulse rounded-lg bg-[var(--bg-surface-2)]" />
                <div className="h-8 animate-pulse rounded-lg bg-[var(--bg-surface-2)]" />
              </div>
            ) : historyEntries.length > 0 ? (
              <ol className="space-y-2.5 border-l-2 border-[var(--border-subtle)] pl-3">
                {historyEntries.map((entry) => {
                  const toMeta = getApplicationStatusMeta(entry.toStatus);
                  const fromLabel =
                    entry.fromStatus !== null && entry.fromStatus !== undefined
                      ? getApplicationStatusMeta(entry.fromStatus).label
                      : null;

                  return (
                    <li key={entry.id} className="relative text-xs">
                      <span
                        className={`absolute -left-[18px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface-elevated)] ${toMeta.dotColor}`}
                      />
                      <p className="font-semibold text-[var(--text-primary)]">
                        {fromLabel ? `${fromLabel} → ${toMeta.label}` : toMeta.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {formatAppliedAt(entry.changedAt)} · {entry.changeSource}
                      </p>
                      {entry.note ? (
                        <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          {entry.note}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                No history entries yet. Changes will appear here automatically.
              </p>
            )}
          </div>

          {/* Resume download pill */}
          {resumeInfo ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Resume on file
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                  <FileTextIcon className="h-3.5 w-3.5 text-[var(--emerald)]" />
                  <span className="truncate">{resumeInfo.resumeFileName}</span>
                </span>
                <button
                  type="button"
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
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                >
                  <DownloadIcon className="h-3 w-3" />
                  Download
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5">
          <Button
            variant="danger"
            size="sm"
            onClick={() => void handleDelete(app.id)}
            disabled={isDeleting || isUpdating}
          >
            <TrashIcon className="h-3.5 w-3.5" />
            {isDeleting ? "Deleting..." : "Delete"}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={isUpdating || isDeleting || !hasPendingChanges}
            onClick={() =>
              void persistApplicationUpdate(
                app,
                draftStatus,
                draftStatus === 1 ? draftInterviewDate || null : null,
                draftNotes,
              )
            }
          >
            {isUpdating ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Bold Page Title + Top Toolbar: View switcher + Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-[var(--text-primary)]">
            Your pipeline
            <span className="text-[var(--emerald-solid)]">.</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {isLoading
              ? "Loading applications..."
              : `${applications.length} tracked ${applications.length === 1 ? "application" : "applications"}${followUpCount > 0 ? ` · ${followUpCount} follow-up${followUpCount === 1 ? "" : "s"} due` : ""}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Table | Board switcher */}
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                viewMode === "table"
                  ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                viewMode === "board"
                  ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <KanbanIcon className="h-3.5 w-3.5" />
              Board
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddOpen(true)}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add application
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsEmlOpen(true)}
          >
            <MailIcon className="h-3.5 w-3.5" />
            Import .eml
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsCsvOpen(true)}
          >
            <UploadIcon className="h-3.5 w-3.5" />
            Import CSV
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadApplicationsCsv(applications)}
            disabled={isLoading || applications.length === 0}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            Export CSV
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleSendTestEmail}
            disabled={isSendingTest}
          >
            <MailIcon className="h-3.5 w-3.5" />
            {isSendingTest ? "Sending..." : "Send reminder test"}
          </Button>
        </div>
      </div>

      {/* Filter pills (Table view) */}
      {viewMode === "table" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
              statusFilter === "all"
                ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            }`}
          >
            All
            <span className="tabular-nums opacity-75">
              {isLoading ? "…" : applications.length}
            </span>
          </button>
          {pipelineStats.map((stat) => (
            <button
              key={stat.value}
              type="button"
              onClick={() => setStatusFilter(stat.value)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                statusFilter === stat.value
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${stat.dotColor}`} />
              {stat.label}
              <span className="tabular-nums opacity-75">
                {isLoading ? "…" : stat.count}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <Card className="border-[var(--rose-border)] bg-[var(--rose-soft)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--rose)]">
                Unable to load application data
              </h3>
              <p className="mt-0.5 text-xs text-[var(--rose)] opacity-90">{error}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void handleRetry()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {isLoading ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-12 animate-pulse rounded-lg bg-[var(--bg-surface-2)]"
            />
          ))}
        </Card>
      ) : null}

      {!isLoading && applications.length === 0 && !error ? (
        <EmptyState
          icon={<LayersIcon className="h-5 w-5" />}
          title="No applications yet"
          description="Apply from Discover Jobs or your Saved shortlist to track stages, notes, and interviews here."
          ctaHref="/jobs"
          ctaLabel="Discover jobs"
        />
      ) : null}

      {/* TABLE VIEW + DOCKED DETAIL DRAWER */}
      {!isLoading && applications.length > 0 && viewMode === "table" ? (
        <div
          className={`grid gap-4 ${
            selectedApplication ? "xl:grid-cols-[1fr_380px]" : ""
          }`}
        >
          <Card padded={false} className="overflow-hidden">
            {/* Mobile stacked rows (no horizontal scroll or badge clipping) */}
            <div className="divide-y divide-[var(--border-subtle)] md:hidden">
              {filteredApplications.map((application) => {
                const statusMeta = getApplicationStatusMeta(application.status);
                const isSelected = selectedId === application.id;
                const needsFollowUp =
                  application.status === 0 &&
                  daysSince(application.appliedAt) >= followUpAfterDays;

                return (
                  <button
                    key={application.id}
                    type="button"
                    onClick={() => setSelectedId(application.id)}
                    className={`flex w-full flex-col gap-2.5 p-3.5 text-left transition ${
                      isSelected
                        ? "bg-[var(--accent-soft)]"
                        : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-primary)]">
                          {application.company.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {application.company}
                          </p>
                          <p className="truncate text-xs text-[var(--text-secondary)]">
                            {application.title}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.badgeClassName}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotColor}`}
                        />
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pl-[42px] text-[11px] text-[var(--text-muted)]">
                      <span className="tabular-nums">
                        Applied {formatAppliedAt(application.appliedAt)}
                      </span>
                      {application.status === 1 && application.interviewDate ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--amber-border)] bg-[var(--amber-soft)] px-1.5 py-0.5 font-medium text-[var(--amber)]">
                          {formatDateOnly(application.interviewDate, {
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          · All day
                        </span>
                      ) : null}
                      {needsFollowUp ? (
                        <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--amber)]">
                          Follow up
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
              {filteredApplications.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-[var(--text-muted)]">
                  No applications match this filter.
                </p>
              ) : null}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    <th className="px-4 py-3">Company / Role</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Applied</th>
                    <th className="px-4 py-3">Interview</th>
                    <th className="px-4 py-3 text-right">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredApplications.map((application) => {
                    const statusMeta = getApplicationStatusMeta(application.status);
                    const isSelected = selectedId === application.id;
                    const needsFollowUp =
                      application.status === 0 &&
                      daysSince(application.appliedAt) >= followUpAfterDays;

                    return (
                      <tr
                        key={application.id}
                        onClick={() => setSelectedId(application.id)}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-[var(--accent-soft)]"
                            : "hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-primary)]">
                              {application.company.charAt(0)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                {application.company}
                              </p>
                              <p className="truncate text-xs text-[var(--text-secondary)]">
                                {application.title}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.badgeClassName}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotColor}`}
                              />
                              {statusMeta.label}
                            </span>
                            {needsFollowUp ? (
                              <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--amber)]">
                                Nudge
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-[var(--text-secondary)]">
                          {formatAppliedAt(application.appliedAt)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {application.status === 1 && application.interviewDate ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 font-medium text-[var(--amber)]">
                              {formatDateOnly(application.interviewDate, {
                                month: "short",
                                day: "numeric",
                              })}{" "}
                              · All day
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[var(--text-muted)]">
                          {application.notes?.trim() ? "View" : "Add"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredApplications.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-[var(--text-muted)]">
                  No applications match this filter.
                </p>
              ) : null}
            </div>
          </Card>

          {/* Desktop docked detail drawer */}
          {selectedApplication ? (
            <Card
              padded={false}
              className="hidden h-[calc(100vh-180px)] min-h-[520px] flex-col overflow-hidden xl:sticky xl:top-20 xl:flex"
            >
              {renderDrawer(selectedApplication)}
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* KANBAN BOARD VIEW */}
      {!isLoading && applications.length > 0 && viewMode === "board" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {boardColumns.map((status) => {
            const meta = getApplicationStatusMeta(status);
            const columnApps = applications.filter((item) => item.status === status);
            const isOver = dropColumn === status;

            return (
              <div
                key={status}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDropColumn(status);
                }}
                onDragLeave={() => setDropColumn(null)}
                onDrop={(event) => {
                  event.preventDefault();
                  handleDrop(status);
                }}
                className={`flex min-h-[420px] flex-col rounded-xl border p-3 transition ${
                  isOver
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span className={`h-2 w-2 rounded-full ${meta.dotColor}`} />
                    {meta.label}
                  </span>
                  <span className="rounded-md bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                    {columnApps.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {columnApps.map((app) => {
                    const isUpdating = updatingIds.includes(app.id);
                    const needsFollowUp =
                      app.status === 0 &&
                      daysSince(app.appliedAt) >= followUpAfterDays;

                    return (
                      <div
                        key={app.id}
                        draggable={!isUpdating}
                        onDragStart={() => setDraggedId(app.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDropColumn(null);
                        }}
                        onClick={() => setSelectedId(app.id)}
                        className={`cursor-pointer rounded-lg border bg-[var(--bg-surface-2)] p-3 transition hover:border-[var(--border-strong)] ${
                          selectedId === app.id
                            ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                            : "border-[var(--border-subtle)]"
                        } ${draggedId === app.id ? "opacity-50" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                              {app.company}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-[var(--text-secondary)]">
                              {app.title}
                            </p>
                          </div>
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[10px] font-semibold text-[var(--text-primary)]">
                            {app.company.charAt(0)}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-[var(--text-muted)]">
                          <span>{formatAppliedAt(app.appliedAt)}</span>
                          {app.status === 1 && app.interviewDate ? (
                            <span className="rounded bg-[var(--amber-soft)] px-1.5 py-0.5 font-semibold text-[var(--amber)]">
                              {formatDateOnly(app.interviewDate, {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          ) : needsFollowUp ? (
                            <span className="rounded bg-[var(--amber-soft)] px-1.5 py-0.5 font-semibold text-[var(--amber)]">
                              {daysSince(app.appliedAt)}d · Follow up
                            </span>
                          ) : null}
                        </div>

                        {/* Quick keyboard/touch stage move */}
                        <div
                          className="mt-2.5 flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <select
                            aria-label={`Move ${app.company} stage`}
                            value={app.status}
                            disabled={isUpdating}
                            onChange={(event) => {
                              const nextStatus = Number(event.target.value) as ApplicationStatus;
                              void persistApplicationUpdate(
                                app,
                                nextStatus,
                                nextStatus === 1
                                  ? toDateOnlyInput(app.interviewDate) || null
                                  : null,
                                app.notes ?? null,
                              );
                            }}
                            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent)]"
                          >
                            {applicationStatusOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                Move to {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}

                  {columnApps.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] px-3 py-8 text-center text-[11px] text-[var(--text-muted)]">
                      Drop roles here
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Mobile / Board slide-over Detail Drawer */}
      {selectedApplication ? (
        <div
          className={`fixed inset-0 z-[180] ${
            viewMode === "table" ? "xl:hidden" : ""
          }`}
        >
          <button
            type="button"
            aria-label="Close detail drawer"
            onClick={() => setSelectedId(null)}
            className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-[2px]"
          />
          <aside className="absolute inset-y-0 right-0 flex w-full max-w-[400px] animate-[slide-in-right_180ms_ease] flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]">
            {renderDrawer(selectedApplication)}
          </aside>
        </div>
      ) : null}
      <AddApplicationModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreated={(created) => {
          setApplications((current) => [created, ...current]);
          setSelectedId(created.id);
          showToast({
            title: "Application added",
            description: `${created.company} — ${created.title} is now tracked.`,
            variant: "success",
          });
        }}
        onError={(message) =>
          showToast({
            title: "Unable to add application",
            description: message,
            variant: "error",
          })
        }
      />

      <CsvImportModal
        isOpen={isCsvOpen}
        onClose={() => setIsCsvOpen(false)}
        onImported={(result) => {
          if (result.importedApplications.length > 0) {
            setApplications((current) => [
              ...result.importedApplications,
              ...current,
            ]);
          }
          showToast({
            title: "CSV import complete",
            description: `Imported ${result.importedCount}, skipped ${result.skippedDuplicateCount} duplicate(s)${result.failedCount > 0 ? `, ${result.failedCount} failed` : ""}.`,
            variant: result.importedCount > 0 ? "success" : "info",
          });
        }}
        onError={(message) =>
          showToast({
            title: "CSV import failed",
            description: message,
            variant: "error",
          })
        }
      />

      <EmlImportModal
        isOpen={isEmlOpen}
        onClose={() => setIsEmlOpen(false)}
        onImported={(result) => {
          if (
            result.importedApplications.length > 0 ||
            result.updatedApplications.length > 0
          ) {
            const updatedMap = new Map(
              result.updatedApplications.map((item) => [item.id, item]),
            );
            setApplications((current) => [
              ...result.importedApplications,
              ...current.map((item) => updatedMap.get(item.id) ?? item),
            ]);
            if (result.updatedApplications.length > 0) {
              setHistoryRefreshKey((k) => k + 1);
            }
          }
          const summaryParts: string[] = [];
          if (result.importedCount > 0) {
            summaryParts.push(`added ${result.importedCount}`);
          }
          if (result.updatedCount > 0) {
            summaryParts.push(`updated ${result.updatedCount}`);
          }
          if (result.skippedDuplicateCount > 0) {
            summaryParts.push(`skipped ${result.skippedDuplicateCount} duplicate(s)`);
          }
          if (result.failedCount > 0) {
            summaryParts.push(`${result.failedCount} failed`);
          }
          showToast({
            title: ".eml import complete",
            description:
              summaryParts.length > 0
                ? summaryParts.join(", ")
                : "No changes applied.",
            variant:
              result.importedCount > 0 || result.updatedCount > 0
                ? "success"
                : "info",
          });
        }}
        onError={(message) =>
          showToast({
            title: ".eml import failed",
            description: message,
            variant: "error",
          })
        }
      />
    </div>
  );
}
