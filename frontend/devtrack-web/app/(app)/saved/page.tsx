"use client";

import { useEffect, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  BookmarkIcon,
  CheckIcon,
  ExternalLinkIcon,
  MapPinIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast-provider";
import { useAuth } from "@/hooks/useAuth";
import {
  createApplication,
  getApplicationStatusMeta,
} from "@/services/applicationService";
import {
  getSavedJobs,
  removeSavedJob,
  type SavedJob,
} from "@/services/jobService";
import {
  fetchProfile,
  loadProfile,
  type JobSeekerProfile,
} from "@/services/profileService";

function formatSavedAt(savedAt: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(savedAt));
}

export default function SavedPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    appliedJobIds: appliedSet,
    applicationsByJobId,
    setApplications,
  } = useApplications();
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [profile, setProfile] = useState<JobSeekerProfile>(() => loadProfile(user?.id));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [applyingIds, setApplyingIds] = useState<string[]>([]);

  async function loadSavedJobs() {
    setError("");
    setIsLoading(true);

    try {
      const jobs = await getSavedJobs();
      setSavedJobs(jobs);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load saved jobs right now.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadSavedJobs();
    void fetchProfile(user?.id)
      .then(setProfile)
      .catch(() => {
        // Fallback to cached profile.
      });
  }, [user?.id]);

  async function handleRemove(jobId: string) {
    setPendingIds((current) => [...current, jobId]);

    try {
      await removeSavedJob(jobId);
      setSavedJobs((current) => current.filter((job) => job.jobId !== jobId));
      showToast({
        title: "Job removed",
        description: "The role was removed from your shortlist.",
        variant: "success",
      });
    } catch (removeError) {
      const nextError =
        removeError instanceof Error
          ? removeError.message
          : "Unable to remove this saved job.";
      setError(nextError);
      showToast({
        title: "Remove failed",
        description: nextError,
        variant: "error",
      });
    } finally {
      setPendingIds((current) => current.filter((id) => id !== jobId));
    }
  }

  async function handleApply(job: SavedJob) {
    setApplyingIds((current) => [...current, job.jobId]);

    const note = profile.coverLetter.trim()
      ? profile.coverLetter.trim() +
        (profile.name.trim()
          ? `\n\n— ${profile.name.trim()}${profile.email.trim() ? ` (${profile.email.trim()})` : ""}`
          : "")
      : `Applied externally to ${job.company}.`;

    try {
      const created = await createApplication({
        jobId: job.jobId,
        title: job.title,
        company: job.company,
        location: job.location,
        url: job.url,
        source: job.source,
        notes: note,
      });

      setApplications((current) =>
        current.some((item) => item.id === created.id || item.jobId === created.jobId)
          ? current
          : [...current, created],
      );

      window.open(job.url, "_blank", "noopener,noreferrer");
      showToast({
        title: "Application added",
        description: `${job.title} is now tracked in your applications pipeline.`,
        variant: "success",
      });
    } catch (applyError) {
      const nextError =
        applyError instanceof Error
          ? applyError.message
          : "Unable to create application tracking entry.";

      if (nextError.includes("already applied")) {
        showToast({
          title: "Already applied",
          description: `${job.title} is already in your applications pipeline.`,
          variant: "success",
        });
      } else {
        setError(nextError);
        showToast({
          title: "Application tracking failed",
          description: nextError,
          variant: "error",
        });
      }
    } finally {
      setApplyingIds((current) => current.filter((id) => id !== job.jobId));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-[var(--text-primary)]">
            Saved shortlist
            <span className="text-[var(--accent)]">.</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {isLoading
              ? "Loading saved jobs..."
              : `${savedJobs.length} saved role${savedJobs.length === 1 ? "" : "s"} ready to apply`}
          </p>
        </div>
      </div>

      {error ? (
        <Card className="border-[var(--rose-border)] bg-[var(--rose-soft)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--rose)]">
                Unable to load your shortlist
              </h3>
              <p className="mt-0.5 text-xs text-[var(--rose)] opacity-90">{error}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void loadSavedJobs()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="animate-pulse space-y-3">
              <div className="h-4 w-24 rounded bg-[var(--bg-surface-2)]" />
              <div className="h-5 w-2/3 rounded bg-[var(--bg-surface-2)]" />
              <div className="h-4 w-1/2 rounded bg-[var(--bg-surface-2)]" />
              <div className="h-9 rounded-lg bg-[var(--bg-surface-2)]" />
            </Card>
          ))}
        </div>
      ) : null}

      {!isLoading && savedJobs.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {savedJobs.map((job) => {
            const isPending = pendingIds.includes(job.jobId);
            const isApplying = applyingIds.includes(job.jobId);
            const isApplied = appliedSet.has(job.jobId);
            const application = applicationsByJobId.get(job.jobId);
            const statusMeta = application
              ? getApplicationStatusMeta(application.status)
              : null;

            return (
              <Card key={job.id} className="flex h-full flex-col justify-between gap-4 rounded-3xl p-5 transition-transform duration-150 hover:-translate-y-0.5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        Saved {formatSavedAt(job.savedAt)}
                      </span>
                      {job.source ? (
                        <span className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                          {job.source}
                        </span>
                      ) : null}
                      {job.salary ? (
                        <span className="rounded-md border border-[var(--emerald-border)] bg-[var(--emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--emerald)]">
                          {job.salary}
                        </span>
                      ) : null}
                      {statusMeta ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClassName}`}
                        >
                          {statusMeta.label}
                        </span>
                      ) : null}
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-primary)]">
                      {job.company.charAt(0)}
                    </span>
                  </div>

                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 block text-base font-semibold text-[var(--text-primary)] transition hover:text-[var(--accent)]"
                  >
                    {job.title}
                  </a>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <span className="font-medium">{job.company}</span>
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                      <MapPinIcon className="h-3 w-3" />
                      {job.location}
                    </span>
                  </div>

                  {job.tags && job.tags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {job.tags.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <Button
                    variant={isApplied ? "secondary" : "primary"}
                    size="sm"
                    className="flex-1"
                    onClick={() => void handleApply(job)}
                    disabled={isApplying || isApplied}
                  >
                    {isApplied ? (
                      <>
                        <CheckIcon className="h-3.5 w-3.5" />
                        Applied
                      </>
                    ) : isApplying ? (
                      "Applying..."
                    ) : (
                      <>
                        Apply externally
                        <ExternalLinkIcon className="h-3.5 w-3.5" />
                      </>
                    )}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void handleRemove(job.jobId)}
                    disabled={isPending}
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    {isPending ? "Removing..." : "Remove"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {!isLoading && savedJobs.length === 0 && !error ? (
        <EmptyState
          icon={<BookmarkIcon className="h-5 w-5" />}
          title="No saved jobs yet"
          description="Save roles from Discover Jobs to build your shortlist and apply when ready."
          ctaHref="/jobs"
          ctaLabel="Discover jobs"
        />
      ) : null}
    </div>
  );
}
