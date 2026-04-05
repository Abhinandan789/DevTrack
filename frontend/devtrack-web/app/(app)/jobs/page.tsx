"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import {
  createApplication,
  getApplications,
} from "@/services/applicationService";
import {
  getJobs,
  getSavedJobs,
  removeSavedJob,
  saveJob,
  type Job,
} from "@/services/jobService";

const filterChips = ["Frontend", "Backend", "Remote", "Full Stack"];
const defaultKeyword = "developer";
const firstPage = 1;
const pageSize = 6;

function JobSkeletonCard() {
  return (
    <Card className="animate-pulse">
      <div className="space-y-4">
        <div className="h-4 w-24 rounded-full bg-slate-200" />
        <div className="h-8 w-2/3 rounded-full bg-slate-200" />
        <div className="h-4 w-1/2 rounded-full bg-slate-200" />
        <div className="h-20 rounded-[20px] bg-slate-100" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-11 rounded-xl bg-slate-200" />
          <div className="h-11 rounded-xl bg-slate-200" />
        </div>
      </div>
    </Card>
  );
}

export default function JobsPage() {
  const { showToast } = useToast();
  const [keyword, setKeyword] = useState(defaultKeyword);
  const [page, setPage] = useState(firstPage);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [applyingIds, setApplyingIds] = useState<string[]>([]);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);
  const appliedSet = useMemo(() => new Set(appliedIds), [appliedIds]);
  const paginatedJobs = useMemo(
    () => jobs.slice((page - 1) * pageSize, page * pageSize),
    [jobs, page],
  );
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(jobs.length / pageSize)),
    [jobs.length],
  );

  async function loadJobs(
    nextKeyword: string,
    options: { isInitialLoad?: boolean; includeSaved?: boolean } = {},
  ) {
    const { isInitialLoad = false, includeSaved = false } = options;

    if (!nextKeyword.trim()) {
      setJobs([]);
      return;
    }

    setError("");
    if (isInitialLoad) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const jobResults = await getJobs(nextKeyword.trim(), "1");
      setJobs(jobResults);
      setPage(firstPage);

      if (includeSaved) {
        const [savedJobs, applications] = await Promise.all([
          getSavedJobs(),
          getApplications(),
        ]);
        setSavedIds(savedJobs.map((item) => item.jobId));
        setAppliedIds(applications.map((item) => item.jobId));
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load jobs right now.",
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    void loadJobs(defaultKeyword, {
      isInitialLoad: true,
      includeSaved: true,
    });
  }, []);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loadJobs(keyword);
  }

  async function handleSaveToggle(job: Job) {
    setPendingIds((current) => [...current, job.id]);

    try {
      if (savedSet.has(job.id)) {
        await removeSavedJob(job.id);
        setSavedIds((current) => current.filter((id) => id !== job.id));
        showToast({
          title: "Job removed",
          description: `${job.title} was removed from your saved jobs.`,
          variant: "success",
        });
      } else {
        await saveJob(job);
        setSavedIds((current) => [...current, job.id]);
        showToast({
          title: "Job saved",
          description: `${job.title} was added to your shortlist.`,
          variant: "success",
        });
      }
    } catch (saveError) {
      const nextError =
        saveError instanceof Error
          ? saveError.message
          : "Unable to update saved jobs.";

      setError(nextError);
      showToast({
        title: "Unable to update saved jobs",
        description: nextError,
        variant: "error",
      });
    } finally {
      setPendingIds((current) => current.filter((id) => id !== job.id));
    }
  }

  async function handleApply(job: Job) {
    setApplyingIds((current) => [...current, job.id]);

    try {
      await createApplication(job.id, `Applied externally to ${job.company}.`);
      setAppliedIds((current) =>
        current.includes(job.id) ? current : [...current, job.id],
      );
      window.open(job.url, "_blank", "noopener,noreferrer");
      showToast({
        title: "Application created",
        description: `${job.title} is now tracked in your applications pipeline.`,
        variant: "success",
      });
    } catch (applyError) {
      const nextError =
        applyError instanceof Error
          ? applyError.message
          : "Unable to create application.";

      setError(nextError);
      showToast({
        title: nextError.includes("already applied")
          ? "You already applied"
          : "Application failed",
        description: nextError.includes("already applied")
          ? `${job.title} is already tracked in your applications pipeline.`
          : nextError,
        variant: "error",
      });
      if (nextError.includes("already applied")) {
        setAppliedIds((current) =>
          current.includes(job.id) ? current : [...current, job.id],
        );
      }
    } finally {
      setApplyingIds((current) => current.filter((id) => id !== job.id));
    }
  }

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-white via-white to-blue-50/70">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-blue-500">
              Discover roles
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
              Search remote-friendly roles and save the best ones fast.
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Search live jobs from the backend provider, keep a shortlist, and
              jump to external applications when you are ready.
            </p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/80 px-4 py-3 text-sm text-blue-700">
            Live job search with save-to-list flow
          </div>
        </div>

        <form
          onSubmit={handleSearch}
          className="mt-6 flex flex-col gap-3 xl:flex-row xl:items-center"
        >
          <Input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="Search roles, skills, companies"
            className="xl:max-w-xl"
          />
          <div className="flex flex-wrap gap-2">
            {filterChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setKeyword(chip.toLowerCase());
                  void loadJobs(chip.toLowerCase());
                }}
                className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              >
                {chip}
              </button>
            ))}
          </div>
          <Button type="submit" variant="primary" className="xl:ml-auto">
            {isRefreshing ? "Searching..." : "Search Jobs"}
          </Button>
        </form>
      </Card>

      {error ? (
        <Card className="border-red-100 bg-red-50/80">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-red-700">
                Something went wrong
              </h3>
              <p className="mt-1 text-sm text-red-600">{error}</p>
            </div>
            <Button
              variant="secondary"
              onClick={() => void loadJobs(keyword)}
            >
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      <section className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {isLoading
          ? Array.from({ length: 6 }).map((_, index) => (
              <JobSkeletonCard key={index} />
            ))
          : paginatedJobs.map((job) => {
              const isSaved = savedSet.has(job.id);
              const isApplied = appliedSet.has(job.id);
              const isApplying = applyingIds.includes(job.id);
              const isPending = pendingIds.includes(job.id);

              return (
                <Card key={job.id} className="group flex h-full flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                        {job.location}
                      </div>
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 block text-lg font-semibold text-slate-950 transition hover:text-blue-700 sm:text-xl"
                      >
                        {job.title}
                      </a>
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        {job.company}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-sm font-semibold text-blue-700">
                      {job.company.charAt(0)}
                    </div>
                  </div>

                  <div className="mt-4 flex-1 rounded-[18px] bg-slate-50/85 p-3.5">
                    <p className="text-sm leading-6 text-slate-600">
                      {job.title} at {job.company} is open for candidates based in{" "}
                      {job.location}. Open the external listing to review the
                      full requirements and application steps.
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {["Remote", "Full-time", "External apply"].map((tag) => (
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
                      variant="secondary"
                      className={`w-full ${
                        isSaved
                          ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                          : ""
                      }`}
                      onClick={() => void handleSaveToggle(job)}
                      disabled={isPending}
                    >
                      {isPending ? "Updating..." : isSaved ? "Saved" : "Save"}
                    </Button>
                  </div>
                </Card>
              );
            })}
      </section>

      {!isLoading && jobs.length === 0 ? (
        <Card className="flex min-h-[260px] flex-col items-center justify-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            O
          </div>
          <h3 className="mt-5 text-xl font-semibold text-slate-950">
            No jobs found
          </h3>
          <p className="mt-2 max-w-md text-sm text-slate-500">
            Try another keyword, or switch one of the suggested filters to find
            a different set of live roles.
          </p>
        </Card>
      ) : null}

      {!isLoading && jobs.length > 0 ? (
        <Card className="bg-white/80">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">Page {page}</p>
              <p className="text-xs text-slate-400">
                {jobs.length} results, {totalPages} page
                {totalPages === 1 ? "" : "s"} total.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                disabled={isRefreshing || page === firstPage}
                onClick={() => setPage((current) => Math.max(firstPage, current - 1))}
              >
                Previous
              </Button>
              <Button
                variant="primary"
                disabled={isRefreshing || page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
