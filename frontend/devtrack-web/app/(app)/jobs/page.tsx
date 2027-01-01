"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useApplications } from "@/components/applications-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  BookmarkIcon,
  BriefcaseIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  EditIcon,
  ExternalLinkIcon,
  FileTextIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { useAuth } from "@/hooks/useAuth";
import {
  createApplication,
  getApplicationStatusMeta,
} from "@/services/applicationService";
import {
  getJobs,
  getSavedJobs,
  removeSavedJob,
  saveJob,
  type Job,
} from "@/services/jobService";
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
import {
  buildSavedSearchHref,
  createSavedSearch,
  deleteSavedSearch,
  getSavedSearches,
  type SavedSearch,
} from "@/services/searchService";

const filterChips = ["Frontend", "Backend", "DevOps", "Full Stack", "Data"];
const pageSize = 12;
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

function JobsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKeyword = searchParams.get("keyword")?.trim() || defaultKeyword;
  const urlTechOnly = searchParams.get("techOnly") !== "false";
  const shouldOpenProfile = searchParams.get("profile") === "1";
  const hasLoadedMetaRef = useRef(false);
  const lastSubmittedFilterRef = useRef<string | null>(null);
  const searchRequestIdRef = useRef(0);
  const parseInFlightRef = useRef(false);
  const uploadInFlightRef = useRef(false);
  const { user } = useAuth();
  const { showToast } = useToast();
  const [keyword, setKeyword] = useState(urlKeyword);
  const [techOnly, setTechOnly] = useState(urlTechOnly);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false);

  const {
    appliedJobIds: appliedSet,
    applicationsByJobId,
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
  const activeJob = useMemo(
    () => jobs.find((job) => job.id === activeJobId) ?? visibleJobs[0] ?? null,
    [activeJobId, jobs, visibleJobs],
  );

  const applyNote = useCallback(
    (job: Job) => {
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
    },
    [profile],
  );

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
        setActiveJobId(jobResults[0]?.id ?? null);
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

  const syncSearchUrl = useCallback(
    (nextKeyword: string, nextTechOnly: boolean) => {
      const trimmed = nextKeyword.trim();
      lastSubmittedFilterRef.current = `${trimmed}|${nextTechOnly}`;
      const target = buildSavedSearchHref({
        keyword: trimmed,
        techOnly: nextTechOnly,
      });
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
    const filterKey = `${urlKeyword}|${urlTechOnly}`;

    if (!isInitialLoad && lastSubmittedFilterRef.current === filterKey) {
      lastSubmittedFilterRef.current = null;
      return;
    }

    lastSubmittedFilterRef.current = null;
    setKeyword(urlKeyword);
    setTechOnly(urlTechOnly);

    void loadJobs(urlKeyword, urlTechOnly, {
      isInitialLoad,
      includeMeta: isInitialLoad,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlKeyword, urlTechOnly]);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    syncSearchUrl(keyword, techOnly);
    await loadJobs(keyword, techOnly);
  }

  function handleTechToggle(next: boolean) {
    setTechOnly(next);
    syncSearchUrl(keyword, next);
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
          // Skip jobs that failed individually.
        }
      }

      const toOpen = targets.filter((job) => created.includes(job.id));
      toOpen.forEach((job) => {
        window.open(job.url, "_blank", "noopener,noreferrer");
      });

      setSelectedIds([]);
      showToast({
        title: "Applications created",
        description: `Tracked ${created.length} of ${targets.length} selected jobs.`,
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
    syncSearchUrl(search.keyword, search.techOnly);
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
        description: "Your details are synced and ready for quick applications.",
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
        description: `Filled ${filled.join(", ")} from ${resumeInfo.resumeFileName}.`,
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
                description: `Filled ${filled.join(", ")} from your resume.`,
                variant: "success",
              });
              return;
            }
          }
        } catch {
          // Optional parse step.
        }
      }

      showToast({
        title: "Resume uploaded",
        description: `${result.data?.resumeFileName ?? "Your resume"} is now attached.`,
        variant: "success",
      });
    } catch (uploadError) {
      setResumeError(
        uploadError instanceof Error ? uploadError.message : "Unable to upload resume.",
      );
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
      setResumeError(
        removeError instanceof Error ? removeError.message : "Unable to remove resume.",
      );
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

  function renderJobDetail(job: Job, options?: { onClose?: () => void }) {
    const isSaved = savedSet.has(job.id);
    const isApplied = appliedSet.has(job.id);
    const isApplying = applyingIds.includes(job.id);
    const isPending = pendingIds.includes(job.id);
    const application = applicationsByJobId.get(job.id);
    const statusMeta = application
      ? getApplicationStatusMeta(application.status)
      : null;
    const postedLabel = formatPostedDate(job.postedDate ?? job.postedAt);
    const description = stripHtml(job.description);

    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-[var(--border-subtle)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-base font-semibold text-[var(--text-primary)]">
                {job.company.charAt(0)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {job.company}
                  </span>
                  {job.source ? (
                    <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                      {job.source}
                    </span>
                  ) : null}
                  {statusMeta ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta.badgeClassName}`}
                    >
                      {statusMeta.label}
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-1 text-lg font-semibold leading-snug text-[var(--text-primary)]">
                  {job.title}
                </h2>
              </div>
            </div>
            {options?.onClose ? (
              <button
                type="button"
                onClick={options.onClose}
                aria-label="Close job details"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1">
              <MapPinIcon className="h-3 w-3 text-[var(--text-muted)]" />
              {job.location}
            </span>
            {job.salary ? (
              <span className="rounded-md border border-[var(--emerald-border)] bg-[var(--emerald-soft)] px-2 py-1 font-semibold text-[var(--emerald)]">
                {job.salary}
              </span>
            ) : null}
            {postedLabel ? (
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1 text-[var(--text-muted)]">
                Posted {postedLabel}
              </span>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              variant={isApplied ? "secondary" : "primary"}
              onClick={() => void handleApply(job)}
              disabled={isApplying || isApplied}
              className="flex-1 sm:flex-none"
            >
              {isApplied ? (
                <>
                  <CheckIcon className="h-4 w-4" />
                  Tracked ({statusMeta?.label ?? "Applied"})
                </>
              ) : isApplying ? (
                "Applying..."
              ) : (
                <>
                  Apply &amp; track
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void handleSaveToggle(job)}
              disabled={isPending}
              className={
                isSaved
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : ""
              }
            >
              <BookmarkIcon className="h-3.5 w-3.5" />
              {isPending ? "Saving..." : isSaved ? "Saved" : "Save"}
            </Button>
            <a
              href={job.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              Open listing
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {job.tags && job.tags.length > 0 ? (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Skills &amp; tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {job.tags.slice(0, 10).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              About the role
            </p>
            <p className="whitespace-pre-line text-sm leading-6 text-[var(--text-secondary)]">
              {description ||
                `${job.title} at ${job.company} is open for candidates in ${job.location}. Open the external listing to read the complete job description and application requirements.`}
            </p>
          </div>
        </div>

        {/* Inline Quick-Apply Profile Ready dock */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                  profileReady || resumeInfo
                    ? "border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                }`}
              >
                <FileTextIcon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {resumeInfo
                    ? `Ready · ${resumeInfo.resumeFileName}`
                    : profileReady
                      ? "Quick-apply profile ready"
                      : "Set up your quick-apply profile"}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {profile.coverLetter.trim()
                    ? "Default cover note will attach automatically"
                    : "Add a cover note or resume for faster applying"}
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setIsProfileOpen(true)}>
              <EditIcon className="h-3 w-3" />
              Edit profile
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-[var(--text-primary)]">
            Find your next role
            <span className="text-[var(--blue)]">.</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Live remote listings from Remote OK, Remotive, Arbeitnow &amp; Adzuna
          </p>
        </div>
      </div>

      {/* Compact Search + Filter Bar */}
      <Card className="space-y-3 rounded-3xl p-4 sm:p-5">
        <form onSubmit={handleSearch} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Search roles, skills, or companies..."
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="primary" className="shrink-0 whitespace-nowrap">
            {isRefreshing ? "Searching..." : "Search Jobs"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="shrink-0 whitespace-nowrap"
            onClick={() => setIsProfileOpen(true)}
          >
            <EditIcon className="h-3.5 w-3.5" />
            {profileReady ? "Profile ready" : "Quick-apply profile"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="shrink-0 whitespace-nowrap"
            onClick={() => setIsSaveSearchOpen((current) => !current)}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Save search
          </Button>
        </form>

        {isSaveSearchOpen ? (
          <div className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-2.5 sm:flex-row sm:items-center">
            <Input
              value={searchName}
              onChange={(event) => setSearchName(event.target.value)}
              placeholder="Name this search, e.g. React Remote"
              className="sm:max-w-xs"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void handleSaveSearch()}
              disabled={!searchName.trim()}
            >
              Save
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={techOnly}
            onClick={() => handleTechToggle(!techOnly)}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
          >
            <span
              className={`relative h-4 w-7 rounded-full transition ${
                techOnly ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
              }`}
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${
                  techOnly ? "left-[14px]" : "left-0.5"
                }`}
              />
            </span>
            Tech only
          </button>

          {filterChips.map((chip) => {
            const isChipActive = keyword.trim().toLowerCase() === chip.toLowerCase();
            return (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  const next = isChipActive ? "" : chip.toLowerCase();
                  setKeyword(next);
                  syncSearchUrl(next, techOnly);
                  void loadJobs(next, techOnly);
                }}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  isChipActive
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                {chip}
              </button>
            );
          })}

          {savedSearches.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 border-l border-[var(--border-subtle)] pl-2">
              {savedSearches.map((search) => (
                <span
                  key={search.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                >
                  <button type="button" onClick={() => void handleRunSavedSearch(search)}>
                    {search.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete saved search ${search.name}`}
                    onClick={() => void handleDeleteSavedSearch(search)}
                    className="opacity-60 hover:opacity-100"
                  >
                    <CloseIcon className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <span className="ml-auto hidden text-[11px] text-[var(--text-muted)] sm:inline">
            Remote OK · Remotive · Arbeitnow · Adzuna
          </span>
        </div>
      </Card>

      {error ? (
        <Card className="border-[var(--rose-border)] bg-[var(--rose-soft)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--rose)]">
                Something went wrong
              </h3>
              <p className="mt-0.5 text-xs text-[var(--rose)] opacity-90">{error}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadJobs(keyword, techOnly)}
            >
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5">
          <p className="text-xs font-semibold text-[var(--accent)]">
            {selectedIds.length} job{selectedIds.length === 1 ? "" : "s"} selected
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleBulkSave()}
              disabled={pendingIds.length > 0}
            >
              Save selected
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleBulkApply()}
              disabled={applyingIds.length > 0}
            >
              Apply to selected
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      {/* SPLIT-PANE TRIAGE */}
      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          <Card className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-lg bg-[var(--bg-surface-2)]"
              />
            ))}
          </Card>
          <Card className="hidden h-[560px] animate-pulse space-y-4 lg:block">
            <div className="h-5 w-1/3 rounded bg-[var(--bg-surface-2)]" />
            <div className="h-7 w-2/3 rounded bg-[var(--bg-surface-2)]" />
            <div className="h-10 w-64 rounded-lg bg-[var(--bg-surface-2)]" />
            <div className="space-y-2.5 pt-4">
              <div className="h-4 w-full rounded bg-[var(--bg-surface-2)]" />
              <div className="h-4 w-5/6 rounded bg-[var(--bg-surface-2)]" />
              <div className="h-4 w-4/6 rounded bg-[var(--bg-surface-2)]" />
            </div>
          </Card>
        </div>
      ) : jobs.length === 0 ? (
        <Card className="flex min-h-[260px] flex-col items-center justify-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-muted)]">
            <BriefcaseIcon className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
            No jobs found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
            Try another keyword, or switch off Tech only to see the full feed.
          </p>
          {techOnly ? (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => handleTechToggle(false)}
            >
              Show all roles
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[380px_1fr] xl:grid-cols-[400px_1fr]">
          {/* Left Queue */}
          <Card
            padded={false}
            className="flex flex-col overflow-hidden lg:h-[calc(100vh-230px)] lg:min-h-[540px]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3.5 py-2 text-[11px] font-medium text-[var(--text-muted)]">
              <span>
                Showing {visibleJobs.length} of {jobs.length} roles
              </span>
              {isRefreshing ? <span>Refreshing...</span> : null}
            </div>

            <div className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {visibleJobs.map((job) => {
                const isActive = activeJob?.id === job.id;
                const isSaved = savedSet.has(job.id);
                const isSelected = selectedSet.has(job.id);
                const application = applicationsByJobId.get(job.id);
                const statusMeta = application
                  ? getApplicationStatusMeta(application.status)
                  : null;
                const postedLabel = formatPostedDate(job.postedDate ?? job.postedAt);

                return (
                  <div
                    key={job.id}
                    onClick={() => {
                      setActiveJobId(job.id);
                      if (typeof window !== "undefined" && window.innerWidth < 1024) {
                        setIsMobileDetailOpen(true);
                      }
                    }}
                    className={`cursor-pointer border-l-[3px] p-3.5 transition ${
                      isActive
                        ? "border-l-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-l-transparent hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          aria-label={`Select ${job.title}`}
                          onClick={(event) => event.stopPropagation()}
                          onChange={() =>
                            setSelectedIds((current) =>
                              isSelected
                                ? current.filter((id) => id !== job.id)
                                : [...current, job.id],
                            )
                          }
                          className="mt-1 h-3.5 w-3.5 shrink-0 rounded accent-[var(--accent)]"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {job.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                            {job.company} · {job.location}
                          </p>
                        </div>
                      </div>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[11px] font-semibold text-[var(--text-primary)]">
                        {job.company.charAt(0)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-6">
                      {job.source ? (
                        <span className="rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                          {job.source}
                        </span>
                      ) : null}
                      {job.salary ? (
                        <span className="rounded bg-[var(--emerald-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--emerald)]">
                          {job.salary}
                        </span>
                      ) : null}
                      {postedLabel ? (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {postedLabel}
                        </span>
                      ) : null}
                      {statusMeta ? (
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta.badgeClassName}`}
                        >
                          {statusMeta.label}
                        </span>
                      ) : isSaved ? (
                        <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                          Saved
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {visibleCount < jobs.length ? (
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-2.5">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() =>
                    setVisibleCount((current) => Math.min(current + pageSize, jobs.length))
                  }
                >
                  Load more ({jobs.length - visibleCount} remaining)
                </Button>
              </div>
            ) : null}
          </Card>

          {/* Right Reading Pane (Desktop) */}
          <Card
            padded={false}
            className="hidden overflow-hidden lg:flex lg:h-[calc(100vh-230px)] lg:min-h-[540px] lg:flex-col"
          >
            {activeJob ? (
              renderJobDetail(activeJob)
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
                Select a job from the queue to inspect details.
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Mobile Reading Pane Drawer */}
      {isMobileDetailOpen && activeJob ? (
        <div className="fixed inset-0 z-[180] lg:hidden">
          <button
            type="button"
            aria-label="Close job details"
            onClick={() => setIsMobileDetailOpen(false)}
            className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-[2px]"
          />
          <aside className="absolute inset-x-0 bottom-0 top-10 flex animate-[fade-up_180ms_ease] flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]">
            {renderJobDetail(activeJob, {
              onClose: () => setIsMobileDetailOpen(false),
            })}
          </aside>
        </div>
      ) : null}

      {/* Quick-Apply Profile Modal */}
      {isProfileOpen ? (
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close profile modal"
            onClick={() => setIsProfileOpen(false)}
            className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-sm"
          />
          <div className="relative z-[221] flex max-h-[90vh] w-full max-w-2xl animate-[fade-up_160ms_ease] flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]">
            <div className="shrink-0 border-b border-[var(--border-subtle)] px-6 py-4 pr-12">
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                aria-label="Close"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                Quick-apply profile
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-[var(--text-primary)]">
                One profile for every application
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Default cover letter attaches to application notes; resume summary powers follow-up emails.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-name" className="text-xs font-medium text-[var(--text-secondary)]">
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
                    <label htmlFor="profile-email" className="text-xs font-medium text-[var(--text-secondary)]">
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
                    <label htmlFor="profile-phone" className="text-xs font-medium text-[var(--text-secondary)]">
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
                  <label htmlFor="profile-cover" className="text-xs font-medium text-[var(--text-secondary)]">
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
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-resume" className="text-xs font-medium text-[var(--text-secondary)]">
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
                    placeholder="2–3 lines: role, key skills, notable projects..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Resume file
                  </label>
                  {resumeInfo ? (
                    <div className="flex flex-col gap-3 rounded-xl border border-[var(--emerald-border)] bg-[var(--emerald-soft)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileTextIcon className="h-4 w-4 text-[var(--emerald)]" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {resumeInfo.resumeFileName}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Updated{" "}
                            {new Intl.DateTimeFormat("en", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            }).format(new Date(resumeInfo.updatedAt))}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleAutoFillFromResume()}
                          disabled={isParsingResume || isUploadingResume}
                        >
                          <SparklesIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
                          {isParsingResume ? "Parsing..." : "Auto-fill"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleResumeDownload()}
                        >
                          <DownloadIcon className="h-3.5 w-3.5" />
                          Download
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void handleResumeRemove()}
                          disabled={isUploadingResume}
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          {isUploadingResume ? "Removing..." : "Remove"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)] p-4 text-center">
                      <label
                        htmlFor="profile-resume-file"
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] ${
                          isUploadingResume ? "pointer-events-none opacity-60" : ""
                        }`}
                      >
                        <UploadIcon className="h-3.5 w-3.5" />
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
                      <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                        Max 5 MB — stored on your profile and used to auto-fill details.
                      </p>
                    </div>
                  )}
                  {resumeError ? (
                    <p className="text-xs font-medium text-[var(--rose)]">{resumeError}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-6 py-3.5">
              <Button variant="secondary" size="sm" onClick={() => setIsProfileOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleProfileSave()}
                disabled={isSavingProfile}
              >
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
