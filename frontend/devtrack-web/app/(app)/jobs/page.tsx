"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useApplications } from "@/components/applications-provider";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { createApplication } from "@/services/applicationService";
import {
  getJobs,
  getSavedJobs,
  removeSavedJob,
  saveJob,
  type Job,
} from "@/services/jobService";
import {
  createSavedSearch,
  deleteSavedSearch,
  getSavedSearches,
  type SavedSearch,
} from "@/services/searchService";
import {
  fetchProfile,
  hasProfile,
  loadProfile,
  saveProfileToServer,
  type JobSeekerProfile,
} from "@/services/profileService";
import {
  deleteResume,
  downloadResume,
  getResumeInfo,
  parseResume,
  uploadResume,
  validateResumeFile,
  type ResumeInfo,
  type ResumeParseResult,
} from "@/services/resumeService";

const filterChips = ["Frontend", "Backend", "DevOps", "Full Stack", "Data"];
const pageSize = 6;
const defaultKeyword = "";

function stripHtml(value?: string) {
  if (!value) {
    return "";
  }

  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatPostedDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const diffDays = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (diffDays <= 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }

  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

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

function JobsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKeyword = searchParams.get("keyword")?.trim() || defaultKeyword;
  const shouldOpenProfile = searchParams.get("profile") === "1";
  const hasLoadedMetaRef = useRef(false);
  const lastSubmittedKeywordRef = useRef<string | null>(null);
  const searchRequestIdRef = useRef(0);
  const parseInFlightRef = useRef(false);
  const uploadInFlightRef = useRef(false);
  const { user } = useAuth();
  const { showToast } = useToast();
  const [keyword, setKeyword] = useState(urlKeyword);
  const [techOnly, setTechOnly] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const {
    appliedJobIds: appliedSet,
    setApplications,
    refreshApplications,
  } = useApplications();
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [applyingIds, setApplyingIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSaveSearchOpen, setIsSaveSearchOpen] = useState(false);
  const [searchName, setSearchName] = useState("");
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profile, setProfile] = useState<JobSeekerProfile>(() => loadProfile(user?.id));
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [resumeInfo, setResumeInfo] = useState<ResumeInfo | null>(null);
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const [isParsingResume, setIsParsingResume] = useState(false);
  const [resumeError, setResumeError] = useState("");

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleJobs = useMemo(
    () => jobs.slice(0, visibleCount),
    [jobs, visibleCount],
  );

  const applyNote = useCallback((job: Job) => {
    const profileData = profile;
    const resumeLine = profileData.resumeFileName
      ? `\n\nResume attached: ${profileData.resumeFileName}`
      : "";

    if (profileData.coverLetter.trim()) {
      const nameLine = profileData.name.trim()
        ? `\n\n— ${profileData.name.trim()}${profileData.email.trim() ? ` (${profileData.email.trim()})` : ""}`
        : "";
      return profileData.coverLetter.trim() + nameLine + resumeLine;
    }

    return `Applied externally to ${job.company}.${resumeLine}`;
  }, [profile]);

  async function loadJobs(
    nextKeyword: string,
    nextTechOnly: boolean,
    options: { isInitialLoad?: boolean; includeMeta?: boolean } = {},
  ) {
    const { isInitialLoad = false, includeMeta = false } = options;
    const requestId = ++searchRequestIdRef.current;

    setError("");
    if (isInitialLoad) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    const metaPromise = includeMeta
      ? Promise.all([
          getSavedJobs(),
          getSavedSearches(),
          getResumeInfo(),
          fetchProfile(user?.id).catch(() => loadProfile(user?.id)),
        ])
      : null;

    try {
      const jobResults = await getJobs(nextKeyword, "1", nextTechOnly);

      if (requestId === searchRequestIdRef.current) {
        setJobs(jobResults);
        setVisibleCount(pageSize);
        setSelectedIds([]);
      }

      if (metaPromise) {
        const [savedJobs, searches, resume, remoteProfile] = await metaPromise;
        setSavedIds(savedJobs.map((item) => item.jobId));
        setSavedSearches(searches);
        setResumeInfo(resume);
        setProfile(remoteProfile);
      }
    } catch (loadError) {
      if (requestId === searchRequestIdRef.current) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load jobs right now.",
        );
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }

  const syncKeywordUrl = useCallback(
    (nextKeyword: string) => {
      const trimmed = nextKeyword.trim();
      lastSubmittedKeywordRef.current = trimmed;
      const target = trimmed
        ? `/jobs?keyword=${encodeURIComponent(trimmed)}`
        : "/jobs";
      router.replace(target, { scroll: false });
    },
    [router],
  );

  useEffect(() => {
    if (shouldOpenProfile) {
      setIsProfileOpen(true);
    }
  }, [shouldOpenProfile]);

  useEffect(() => {
    const isInitialLoad = !hasLoadedMetaRef.current;
    hasLoadedMetaRef.current = true;

    // Avoid firing a duplicate request when this URL change came from our own page search.
    if (!isInitialLoad && lastSubmittedKeywordRef.current === urlKeyword) {
      lastSubmittedKeywordRef.current = null;
      return;
    }

    lastSubmittedKeywordRef.current = null;
    setKeyword(urlKeyword);

    void loadJobs(urlKeyword, techOnly, {
      isInitialLoad,
      includeMeta: isInitialLoad,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlKeyword]);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    syncKeywordUrl(keyword);
    await loadJobs(keyword, techOnly);
  }

  function handleTechToggle(next: boolean) {
    setTechOnly(next);
    void loadJobs(keyword, next);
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
      const created = await createApplication({
        jobId: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        url: job.url,
        source: job.source,
        notes: applyNote(job),
      });
      setApplications((current) =>
        current.some((item) => item.id === created.id || item.jobId === created.jobId)
          ? current
          : [...current, created],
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
        void refreshApplications().catch(() => {
          // Keep existing state if background refresh fails.
        });
      }
    } finally {
      setApplyingIds((current) => current.filter((id) => id !== job.id));
    }
  }

  async function handleBulkSave() {
    const targets = jobs.filter((job) => selectedSet.has(job.id));
    const toSave = targets.filter((job) => !savedSet.has(job.id));

    if (toSave.length === 0) {
      setSelectedIds([]);
      showToast({
        title: "Already saved",
        description: "Every selected job is already on your shortlist.",
        variant: "success",
      });
      return;
    }

    setPendingIds((current) => [...current, ...toSave.map((job) => job.id)]);

    try {
      await Promise.all(toSave.map((job) => saveJob(job)));
      setSavedIds((current) => [
        ...new Set([...current, ...toSave.map((job) => job.id)]),
      ]);
      setSelectedIds([]);
      showToast({
        title: "Saved to shortlist",
        description: `${toSave.length} job${toSave.length === 1 ? "" : "s"} added to your shortlist.`,
        variant: "success",
      });
    } catch (bulkError) {
      const nextError =
        bulkError instanceof Error
          ? bulkError.message
          : "Unable to update the selection.";

      setError(nextError);
      showToast({ title: "Bulk save failed", description: nextError, variant: "error" });
    } finally {
      setPendingIds((current) =>
        current.filter((id) => !toSave.some((job) => job.id === id)),
      );
    }
  }

  async function handleBulkApply() {
    const targets = jobs.filter((job) => selectedSet.has(job.id));

    setApplyingIds((current) => [...current, ...targets.map((job) => job.id)]);

    try {
      const fresh = targets.filter((job) => !appliedSet.has(job.id));
      const created: string[] = [];

      for (const job of fresh) {
        try {
          const application = await createApplication({
            jobId: job.id,
            title: job.title,
            company: job.company,
            location: job.location,
            url: job.url,
            source: job.source,
            notes: applyNote(job),
          });
          setApplications((current) =>
            current.some(
              (item) => item.id === application.id || item.jobId === application.jobId,
            )
              ? current
              : [...current, application],
          );
          created.push(job.id);
        } catch {
          // Skip jobs that were already applied or failed individually.
        }
      }

      // Only open tabs for jobs that were actually tracked this round.
      const toOpen = targets.filter((job) => created.includes(job.id));
      toOpen.forEach((job) => {
        window.open(job.url, "_blank", "noopener,noreferrer");
      });

      setSelectedIds([]);
      showToast({
        title: "Applications created",
        description: `Tracked ${created.length} of ${targets.length} selected jobs. Tabs opened for review.`,
        variant: "success",
      });
    } finally {
      setApplyingIds((current) =>
        current.filter((id) => !targets.some((job) => job.id === id)),
      );
    }
  }

  async function handleSaveSearch() {
    const name = searchName.trim();
    if (!name) {
      return;
    }

    try {
      const created = await createSavedSearch({ name, keyword, techOnly });
      setSavedSearches((current) => [...current, created]);
      setSearchName("");
      setIsSaveSearchOpen(false);
      showToast({
        title: "Search saved",
        description: `${name} was added to your saved searches.`,
        variant: "success",
      });
    } catch (saveError) {
      const nextError =
        saveError instanceof Error ? saveError.message : "Unable to save search.";
      showToast({ title: "Save failed", description: nextError, variant: "error" });
    }
  }

  async function handleRunSavedSearch(search: SavedSearch) {
    setKeyword(search.keyword);
    setTechOnly(search.techOnly);
    syncKeywordUrl(search.keyword);
    await loadJobs(search.keyword, search.techOnly);
  }

  async function handleDeleteSavedSearch(search: SavedSearch) {
    try {
      await deleteSavedSearch(search.id);
      setSavedSearches((current) =>
        current.filter((item) => item.id !== search.id),
      );
    } catch (deleteError) {
      const nextError =
        deleteError instanceof Error ? deleteError.message : "Unable to delete search.";
      showToast({ title: "Delete failed", description: nextError, variant: "error" });
    }
  }

  async function handleProfileSave() {
    setIsSavingProfile(true);
    try {
      const saved = await saveProfileToServer(profile, user?.id);
      setProfile(saved);
      setIsProfileOpen(false);
      showToast({
        title: "Profile saved",
        description: "Your details are synced and ready for one-click applications and follow-ups.",
        variant: "success",
      });
    } catch (saveError) {
      showToast({
        title: "Profile save failed",
        description:
          saveError instanceof Error ? saveError.message : "Unable to save profile.",
        variant: "error",
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  /**
   * Merges parsed resume fields into the profile, only filling in fields the
   * user hasn't already typed. Returns the list of fields that were filled.
   * Computed from the current state outside the updater so the updater stays
   * pure (React may invoke updaters more than once in dev StrictMode).
   */
  function applyParsedResume(parsed: ResumeParseResult) {
    const filled: string[] = [];
    const next = { ...profile };

    if (!next.name.trim() && parsed.name.trim()) {
      next.name = parsed.name.trim();
      filled.push("name");
    }
    if (!next.email.trim() && parsed.email.trim()) {
      next.email = parsed.email.trim();
      filled.push("email");
    }
    if (!next.phone.trim() && parsed.phone.trim()) {
      next.phone = parsed.phone.trim();
      filled.push("phone");
    }

    if (!next.resume.trim() && (parsed.skills.length > 0 || parsed.yearsOfExperience)) {
      const parts: string[] = [];
      if (parsed.yearsOfExperience) {
        parts.push(`${parsed.yearsOfExperience}+ years of experience`);
      }
      if (parsed.skills.length > 0) {
        parts.push(`Skills: ${parsed.skills.slice(0, 10).join(", ")}`);
      }
      next.resume = parts.join(". ");
      filled.push("resume summary");
    }

    setProfile(next);
    return filled;
  }

  async function runParseResumeOnce() {
    if (parseInFlightRef.current) {
      return null;
    }

    parseInFlightRef.current = true;
    try {
      return await parseResume();
    } finally {
      parseInFlightRef.current = false;
    }
  }

  async function handleAutoFillFromResume() {
    if (!resumeInfo) {
      setResumeError("Upload a resume first, then auto-fill your profile.");
      return;
    }

    if (parseInFlightRef.current) {
      return;
    }

    setIsParsingResume(true);
    setResumeError("");

    try {
      const parsed = await runParseResumeOnce();
      if (!parsed) {
        setResumeError("Couldn't read text from this resume — fill the fields manually.");
        return;
      }

      const isEmpty =
        !parsed.name.trim() &&
        !parsed.email.trim() &&
        !parsed.phone.trim() &&
        !parsed.yearsOfExperience &&
        parsed.skills.length === 0;

      if (isEmpty) {
        setResumeError("No text could be read from this resume — fill the fields manually.");
        return;
      }

      const filled = applyParsedResume(parsed);

      if (filled.length === 0) {
        showToast({
          title: "Nothing to auto-fill",
          description: "Your profile fields are already filled in.",
          variant: "success",
        });
        return;
      }

      showToast({
        title: "Profile prefilled",
        description: `Filled ${filled.join(", ")} from ${resumeInfo.resumeFileName}. Review before saving.`,
        variant: "success",
      });
    } catch (parseError) {
      setResumeError(
        parseError instanceof Error
          ? parseError.message
          : "Unable to parse the resume right now.",
      );
    } finally {
      setIsParsingResume(false);
    }
  }

  async function handleResumeUpload(file: File) {
    if (uploadInFlightRef.current) {
      return;
    }

    const validationError = validateResumeFile(file);
    if (validationError) {
      setResumeError(validationError);
      return;
    }

    uploadInFlightRef.current = true;
    setResumeError("");
    setIsUploadingResume(true);

    try {
      const result = await uploadResume(file);
      const nextInfo: ResumeInfo | null = result.data
        ? {
            resumeFileName: result.data.resumeFileName,
            resumeContentType: result.data.resumeContentType,
            updatedAt: result.data.updatedAt,
          }
        : null;
      setResumeInfo(nextInfo);
      setProfile((current) => ({
        ...current,
        resumeFileName: result.data?.resumeFileName ?? current.resumeFileName,
      }));

      // Best-effort auto-fill only when at least one profile field is still empty,
      // and guarded against duplicate concurrent parse requests.
      const hasEmptyProfileField =
        !profile.name.trim() ||
        !profile.email.trim() ||
        !profile.phone.trim() ||
        !profile.resume.trim();

      if (hasEmptyProfileField) {
        try {
          const parsed = await runParseResumeOnce();
          if (parsed) {
            const filled = applyParsedResume(parsed);
            if (filled.length > 0) {
              showToast({
                title: "Resume uploaded & profile prefilled",
                description: `Filled ${filled.join(", ")} from your resume — review before saving.`,
                variant: "success",
              });
              return;
            }
          }
        } catch {
          // Parsing is optional; continue with a plain upload toast.
        }
      }

      showToast({
        title: "Resume uploaded",
        description: `${result.data?.resumeFileName ?? "Your resume"} is now attached to your applications.`,
        variant: "success",
      });
    } catch (uploadError) {
      const message =
        uploadError instanceof Error ? uploadError.message : "Unable to upload resume.";
      setResumeError(message);
    } finally {
      uploadInFlightRef.current = false;
      setIsUploadingResume(false);
    }
  }

  async function handleResumeRemove() {
    setIsUploadingResume(true);

    try {
      await deleteResume();
      setResumeInfo(null);
      setProfile((current) => ({ ...current, resumeFileName: undefined }));
      showToast({
        title: "Resume removed",
        description: "Your resume was removed from your profile.",
        variant: "success",
      });
    } catch (removeError) {
      const message =
        removeError instanceof Error ? removeError.message : "Unable to remove resume.";
      setResumeError(message);
    } finally {
      setIsUploadingResume(false);
    }
  }

  async function handleResumeDownload() {
    try {
      await downloadResume(resumeInfo?.resumeFileName ?? "resume");
    } catch {
      showToast({
        title: "Download failed",
        description: "Unable to download your resume right now.",
        variant: "error",
      });
    }
  }

  const profileReady = hasProfile(profile);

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
              Aggregates live roles from Remote OK, Remotive, Arbeitnow, and
              Adzuna — showing tags, posting dates, and salary when provided.
              Tech filter is on by default.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="rounded-2xl border border-blue-100 bg-blue-50/80 px-4 py-3 text-sm font-medium text-blue-700 transition hover:bg-blue-100"
            >
              {profileReady ? "✎ Quick-apply profile" : "✎ Set up quick-apply profile"}
            </button>
            <button
              type="button"
              onClick={() => setIsSaveSearchOpen((current) => !current)}
              className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white"
            >
              + Save current search
            </button>
          </div>
        </div>

        {isSaveSearchOpen ? (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/80 p-4 sm:flex-row sm:items-center">
            <Input
              value={searchName}
              onChange={(event) => setSearchName(event.target.value)}
              placeholder="Name this search, e.g. React roles"
              className="sm:max-w-sm"
            />
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleSaveSearch()}
              disabled={!searchName.trim()}
            >
              Save search
            </Button>
          </div>
        ) : null}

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
                  const next = chip.toLowerCase();
                  setKeyword(next);
                  syncKeywordUrl(next);
                  void loadJobs(next, techOnly);
                }}
                className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              >
                {chip}
              </button>
            ))}
          </div>
          <Button type="submit" variant="primary" className="shrink-0 whitespace-nowrap xl:ml-auto">
            {isRefreshing ? "Searching..." : "Search Jobs"}
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={techOnly}
            onClick={() => handleTechToggle(!techOnly)}
            className="flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-blue-200"
          >
            <span
              className={`relative h-5 w-9 rounded-full transition ${
                techOnly ? "bg-blue-600" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                  techOnly ? "left-[18px]" : "left-0.5"
                }`}
              />
            </span>
            Tech roles only
          </button>
          {savedSearches.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
                Saved
              </span>
              {savedSearches.map((search) => (
                <span
                  key={search.id}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                >
                  <button
                    type="button"
                    onClick={() => void handleRunSavedSearch(search)}
                  >
                    {search.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete saved search ${search.name}`}
                    onClick={() => void handleDeleteSavedSearch(search)}
                    className="text-slate-300 transition group-hover:text-rose-500"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>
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
            <Button variant="secondary" onClick={() => void loadJobs(keyword, techOnly)}>
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {selectedIds.length > 0 ? (
        <Card className="border-blue-100 bg-blue-50/60">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-800">
                {selectedIds.length} job{selectedIds.length === 1 ? "" : "s"} selected
              </p>
              <p className="text-xs text-blue-600">
                Save them all to your shortlist, or apply to all at once.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                className="border-blue-200 bg-white text-blue-700 hover:bg-blue-100"
                onClick={() => void handleBulkSave()}
                disabled={pendingIds.length > 0}
              >
                {pendingIds.length > 0 ? "Saving..." : "Save selected"}
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleBulkApply()}
                disabled={applyingIds.length > 0}
              >
                {applyingIds.length > 0 ? "Applying..." : "Apply to selected"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setSelectedIds([])}
                className="border-transparent bg-transparent text-slate-500 hover:bg-white"
              >
                Clear
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      <section className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {isLoading
          ? Array.from({ length: 6 }).map((_, index) => (
              <JobSkeletonCard key={index} />
            ))
          : visibleJobs.map((job) => {
              const isSaved = savedSet.has(job.id);
              const isApplied = appliedSet.has(job.id);
              const isApplying = applyingIds.includes(job.id);
              const isPending = pendingIds.includes(job.id);
              const isSelected = selectedSet.has(job.id);
              const description = stripHtml(job.description);

              return (
                <Card
                  key={job.id}
                  className={`group flex h-full flex-col transition ${
                    isSelected ? "border-blue-300 ring-4 ring-blue-100" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                          {job.location}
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
                        {formatPostedDate(job.postedDate ?? job.postedAt) ? (
                          <span className="inline-flex rounded-full bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-400">
                            {formatPostedDate(job.postedDate ?? job.postedAt)}
                          </span>
                        ) : null}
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
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-sm font-semibold text-blue-700">
                        {job.company.charAt(0)}
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-500">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() =>
                            setSelectedIds((current) =>
                              isSelected
                                ? current.filter((id) => id !== job.id)
                                : [...current, job.id],
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                        />
                        Select
                      </label>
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
                      {description
                        ? description.slice(0, 220)
                        : `${job.title} at ${job.company} is open for candidates based in ${job.location}. Open the external listing to review the full requirements and application steps.`}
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
                      {isApplied
                        ? "Applied"
                        : isApplying
                          ? "Applying..."
                          : "Apply"}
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
            Try another keyword, or switch off the tech-only filter to see the
            full feed.
          </p>
          {techOnly ? (
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => handleTechToggle(false)}
            >
              Show all roles
            </Button>
          ) : null}
        </Card>
      ) : null}

      {!isLoading && jobs.length > 0 ? (
        <Card className="bg-white/80">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">
                Showing {visibleJobs.length} of {jobs.length} jobs
              </p>
              <p className="text-xs text-slate-400">
                Load more results when you want to scan deeper into the current list.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                disabled={isRefreshing || visibleCount >= jobs.length}
                onClick={() =>
                  setVisibleCount((current) => Math.min(current + pageSize, jobs.length))
                }
              >
                {visibleCount >= jobs.length ? "All jobs loaded" : "Load More"}
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {isProfileOpen ? (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close profile modal"
            onClick={() => setIsProfileOpen(false)}
            className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
          />
          <div className="relative z-[201] flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-white/70 bg-white/95 shadow-2xl shadow-slate-900/15 backdrop-blur">
            <div className="shrink-0 border-b border-slate-100 px-6 py-4 pr-12">
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                ×
              </button>
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-blue-500">
                Quick-apply profile
              </p>
              <h2 className="mt-1 text-xl font-semibold text-slate-950">
                One profile for every application
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Default cover letter attaches to application notes; resume summary powers follow-up emails.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-name" className="text-sm font-medium text-slate-700">
                      Full name
                    </label>
                    <Input
                      id="profile-name"
                      value={profile.name}
                      onChange={(event) =>
                        setProfile((current) => ({ ...current, name: event.target.value }))
                      }
                      placeholder="Your name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="profile-email" className="text-sm font-medium text-slate-700">
                      Email
                    </label>
                    <Input
                      id="profile-email"
                      type="email"
                      value={profile.email}
                      onChange={(event) =>
                        setProfile((current) => ({ ...current, email: event.target.value }))
                      }
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="profile-phone" className="text-sm font-medium text-slate-700">
                      Phone
                    </label>
                    <Input
                      id="profile-phone"
                      value={profile.phone}
                      onChange={(event) =>
                        setProfile((current) => ({ ...current, phone: event.target.value }))
                      }
                      placeholder="Optional"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="profile-cover" className="text-sm font-medium text-slate-700">
                    Default cover letter
                  </label>
                  <textarea
                    id="profile-cover"
                    value={profile.coverLetter}
                    onChange={(event) =>
                      setProfile((current) => ({
                        ...current,
                        coverLetter: event.target.value,
                      }))
                    }
                    rows={3}
                    placeholder="Short intro used in application notes..."
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-sm text-slate-900 shadow-sm shadow-slate-200/50 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="profile-resume" className="text-sm font-medium text-slate-700">
                    Resume summary
                  </label>
                  <textarea
                    id="profile-resume"
                    value={profile.resume}
                    onChange={(event) =>
                      setProfile((current) => ({
                        ...current,
                        resume: event.target.value,
                      }))
                    }
                    rows={3}
                    placeholder="2-3 lines: role, key skills, notable projects..."
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-sm text-slate-900 shadow-sm shadow-slate-200/50 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-100"
                  />
                </div>

              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium text-slate-700">
                  Resume file (attached to follow-up emails)
                </label>
                {resumeInfo ? (
                  <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        📄 {resumeInfo.resumeFileName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Updated{" "}
                        {new Intl.DateTimeFormat("en", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }).format(new Date(resumeInfo.updatedAt))}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAutoFillFromResume()}
                        disabled={isParsingResume || isUploadingResume}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isParsingResume ? "Parsing..." : "✨ Auto-fill profile"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResumeDownload()}
                        className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                      >
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResumeRemove()}
                        disabled={isUploadingResume}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isUploadingResume ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
                    <label
                      htmlFor="profile-resume-file"
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-100 ${
                        isUploadingResume ? "pointer-events-none opacity-60" : "border border-slate-200"
                      }`}
                    >
                      {isUploadingResume ? "Uploading..." : "Choose PDF / DOC / DOCX / TXT"}
                    </label>
                    <input
                      id="profile-resume-file"
                      type="file"
                      accept=".pdf,.doc,.docx,.txt"
                      className="sr-only"
                      disabled={isUploadingResume}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) {
                          void handleResumeUpload(file);
                        }
                        event.target.value = "";
                      }}
                    />
                    <p className="mt-2 text-xs text-slate-400">
                      Max 5 MB — stored on your profile and attached to follow-up
                      emails.
                    </p>
                  </div>
                )}
                {resumeError ? (
                  <p className="text-xs font-medium text-rose-600">{resumeError}</p>
                ) : null}
              </div>
              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-3 border-t border-slate-100 bg-white/95 px-6 py-4">
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="rounded-2xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <Button variant="primary" onClick={() => void handleProfileSave()} disabled={isSavingProfile}>
                {isSavingProfile ? "Saving..." : "Save profile"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={null}>
      <JobsPageContent />
    </Suspense>
  );
}
