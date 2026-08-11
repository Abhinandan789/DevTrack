"use client";

import { useEffect, useMemo, useState } from "react";

import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast-provider";
import { clampPage } from "@/utils/pagination";
import {
  createApplication,
  getApplications,
} from "@/services/applicationService";
import {
  getSavedJobs,
  removeSavedJob,
  type SavedJob,
} from "@/services/jobService";
import { loadProfile } from "@/services/profileService";

const savedPageSize = 6;

function SavedJobSkeleton() {
  return (
    <Card className="animate-pulse">
      <div className="space-y-4">
        <div className="h-4 w-24 rounded-full bg-slate-200" />
        <div className="h-7 w-2/3 rounded-full bg-slate-200" />
        <div className="h-4 w-1/2 rounded-full bg-slate-200" />
        <div className="h-16 rounded-[20px] bg-slate-100" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-11 rounded-xl bg-slate-200" />
          <div className="h-11 rounded-xl bg-slate-200" />
        </div>
      </div>
    </Card>
  );
}

function formatSavedAt(savedAt: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(savedAt));
}

export default function SavedPage() {
  const { showToast } = useToast();
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [applyingIds, setApplyingIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  const appliedSet = useMemo(() => new Set(appliedIds), [appliedIds]);
  const totalPages = Math.max(1, Math.ceil(savedJobs.length / savedPageSize));
  const safePage = clampPage(currentPage, totalPages);
  const visibleSavedJobs = useMemo(
    () =>
      savedJobs.slice(
        (safePage - 1) * savedPageSize,
        safePage * savedPageSize,
      ),
    [savedJobs, safePage],
  );
  const firstVisibleIndex = (safePage - 1) * savedPageSize;
  const lastVisibleIndex = Math.min(
    firstVisibleIndex + savedPageSize,
    savedJobs.length,
  );

  async function loadSavedJobs() {
    setError("");
    setIsLoading(true);

    try {
      const [jobs, applications] = await Promise.all([
        getSavedJobs(),
        getApplications(),
      ]);

      setSavedJobs(jobs);
      setAppliedIds(applications.map((item) => item.jobId));
      setCurrentPage(1);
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
  }, []);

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

    const profile = loadProfile();
    const note = profile.coverLetter.trim()
      ? profile.coverLetter.trim() +
        (profile.name.trim()
          ? `\n\n— ${profile.name.trim()}${profile.email.trim() ? ` (${profile.email.trim()})` : ""}`
          : "")
      : `Applied externally to ${job.company}.`;

    try {
      await createApplication({
        jobId: job.jobId,
        title: job.title,
        company: job.company,
        location: job.location,
        url: job.url,
        source: job.source,
        notes: note,
      });

      setAppliedIds((current) =>
        current.includes(job.jobId) ? current : [...current, job.jobId],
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
        setAppliedIds((current) =>
          current.includes(job.jobId) ? current : [...current, job.jobId],
        );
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
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-white to-slate-50">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-slate-950">Saved Jobs</h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Keep a shortlist of promising roles here, then move them into the
              applications pipeline when you apply externally.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-500">
            {savedJobs.length} saved role{savedJobs.length === 1 ? "" : "s"}
          </div>
        </div>
      </Card>

      {error ? (
        <Card className="border-red-100 bg-red-50/80">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-red-700">
                Unable to load your shortlist
              </h3>
              <p className="mt-1 text-sm text-red-600">{error}</p>
            </div>
            <Button variant="secondary" onClick={() => void loadSavedJobs()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <SavedJobSkeleton key={index} />
          ))}
        </div>
      ) : null}

      {!isLoading && savedJobs.length > 0 ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {visibleSavedJobs.map((job) => {
            const isPending = pendingIds.includes(job.jobId);
            const isApplying = applyingIds.includes(job.jobId);
            const isApplied = appliedSet.has(job.jobId);

            return (
              <Card key={job.id} className="group flex h-full flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                        Saved {formatSavedAt(job.savedAt)}
                      </span>
                      {job.source ? (
                        <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600">
                          {job.source}
                        </span>
                      ) : null}
                      {job.salary ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          {job.salary}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-slate-950 transition group-hover:text-blue-700 sm:text-xl">
                      {job.title}
                    </h3>
                    <p className="mt-1 text-sm font-medium text-slate-500">
                      {job.company}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-sm font-semibold text-slate-700">
                    {job.company.charAt(0)}
                  </div>
                </div>

                {job.tags && job.tags.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-4 flex-1 rounded-[18px] bg-slate-50/85 p-3.5">
                  <p className="text-sm leading-6 text-slate-600">
                    {job.title} is saved to your shortlist for {job.location}.
                    Open the external role when you are ready to apply, or remove
                    it if it is no longer a fit.
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {[job.location, "Shortlist", "External apply"].map((tag) => (
                    <span
                      key={`${job.id}-${tag}`}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <Button
                    variant={isApplied ? "secondary" : "primary"}
                    className="w-full"
                    onClick={() => void handleApply(job)}
                    disabled={isApplying || isApplied}
                  >
                    {isApplied ? "Applied" : isApplying ? "Applying..." : "Apply"}
                  </Button>
                  <Button
                    variant="danger"
                    className="w-full"
                    onClick={() => void handleRemove(job.jobId)}
                    disabled={isPending}
                  >
                    {isPending ? "Removing..." : "Remove"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {!isLoading && savedJobs.length > 0 && totalPages > 1 ? (
        <Card className="bg-white/80">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">
                Showing {firstVisibleIndex + 1}–{lastVisibleIndex} of{" "}
                {savedJobs.length} saved roles
              </p>
              <p className="text-xs text-slate-400">
                Page {safePage} of {totalPages}
              </p>
            </div>
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        </Card>
      ) : null}

      {!isLoading && savedJobs.length === 0 && !error ? (
        <EmptyState
          icon="S"
          title="No saved jobs yet"
          description="Save roles from the Jobs page to build your shortlist and decide what to apply for next."
          ctaHref="/jobs"
          ctaLabel="Browse jobs"
        />
      ) : null}
    </div>
  );
}
