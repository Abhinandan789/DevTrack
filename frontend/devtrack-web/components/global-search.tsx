"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  getApplications,
  getApplicationStatusMeta,
  type Application,
} from "@/services/applicationService";
import { getJobs, getSavedJobs, type Job, type SavedJob } from "@/services/jobService";
import { cleanField } from "@/utils/jobText";

type SearchResult = {
  id: string;
  typeLabel: string;
  title: string;
  subtitle: string;
  icon: string;
  accentClassName: string;
  href?: string;
  url?: string;
};

type GlobalSearchProps = {
  onClose: () => void;
};

function initialsFor(value: string) {
  const parts = value.trim().split(/\s+/);
  const first = parts[0]?.charAt(0) ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

export function GlobalSearch({ onClose }: GlobalSearchProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [liveJobs, setLiveJobs] = useState<Job[]>([]);
  const [isLiveLoading, setIsLiveLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestSeq = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    void getApplications()
      .then(setApplications)
      .catch(() => setApplications([]));
    void getSavedJobs()
      .then(setSavedJobs)
      .catch(() => setSavedJobs([]));
  }, []);

  useEffect(() => {
    const keyword = query.trim();

    if (keyword.length < 2) {
      setLiveJobs([]);
      setIsLiveLoading(false);
      return;
    }

    setIsLiveLoading(true);
    const seq = ++requestSeq.current;
    const timeoutId = window.setTimeout(() => {
      void getJobs(keyword, 1, 6, false)
        .then((result) => {
          if (seq === requestSeq.current) {
            setLiveJobs(result.items);
            setIsLiveLoading(false);
          }
        })
        .catch(() => {
          if (seq === requestSeq.current) {
            setLiveJobs([]);
            setIsLiveLoading(false);
          }
        });
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [query]);

  const normalized = query.trim().toLowerCase();
  const matches = (value?: string | null) =>
    !value || value.toLowerCase().includes(normalized);

  const appResults: SearchResult[] = useMemo(
    () =>
      applications
        .filter(
          (item) =>
            !normalized || matches(item.title) || matches(item.company),
        )
        .slice(0, 4)
        .map((item) => ({
          id: `app-${item.id}`,
          typeLabel: getApplicationStatusMeta(item.status).label,
          title: cleanField(item.title),
          subtitle: cleanField(item.company),
          icon: initialsFor(item.company),
          accentClassName: "bg-blue-50 text-blue-700",
          href: "/applications",
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applications, normalized],
  );

  const savedResults: SearchResult[] = useMemo(
    () =>
      savedJobs
        .filter(
          (item) =>
            !normalized || matches(item.title) || matches(item.company),
        )
        .slice(0, 4)
        .map((item) => ({
          id: `saved-${item.id}`,
          typeLabel: "Saved",
          title: cleanField(item.title),
          subtitle: `${cleanField(item.company)} · ${cleanField(item.location)}`,
          icon: initialsFor(item.company),
          accentClassName: "bg-amber-50 text-amber-700",
          href: "/saved",
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [savedJobs, normalized],
  );

  const liveResults: SearchResult[] = useMemo(
    () =>
      liveJobs.slice(0, 6).map((item) => ({
        id: `job-${item.id}`,
        typeLabel: item.source || "Live",
        title: cleanField(item.title),
        subtitle: `${cleanField(item.company)} · ${cleanField(item.location)}`,
        icon: initialsFor(item.company),
        accentClassName: "bg-indigo-50 text-indigo-700",
        url: item.url,
      })),
    [liveJobs],
  );

  const results = [...appResults, ...savedResults, ...liveResults];

  useEffect(() => {
    setSelectedIndex(0);
  }, [results.length, query]);

  function openResult(result: SearchResult) {
    if (result.href) {
      onClose();
      router.push(result.href);
    } else if (result.url) {
      window.open(result.url, "_blank", "noopener,noreferrer");
      onClose();
    }
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      onClose();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((current) =>
        Math.min(current + 1, Math.max(results.length - 1, 0)),
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((current) => Math.max(current - 1, 0));
      return;
    }

    if (event.key === "Enter" && results.length > 0) {
      event.preventDefault();
      const target = results[Math.min(selectedIndex, results.length - 1)];
      if (target) {
        openResult(target);
      }
    }
  }

  if (!mounted) {
    return null;
  }

  const showEmptyState =
    !isLiveLoading && results.length === 0 && normalized.length >= 2;

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-start justify-center p-4 pt-[9vh]">
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
      />

      <div className="relative z-[201] w-full max-w-xl overflow-hidden rounded-[30px] border border-white/70 bg-white/95 shadow-2xl shadow-slate-900/20 backdrop-blur">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <svg
            className="h-5 w-5 shrink-0 text-slate-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search jobs, companies, applications…"
            className="w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400"
          />
          <kbd className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {appResults.length > 0 ? (
            <SearchSection label="Applications">
              {appResults.map((result, index) => (
                <SearchRow
                  key={result.id}
                  result={result}
                  isActive={index === selectedIndex}
                  onSelect={() => setSelectedIndex(index)}
                  onOpen={() => openResult(result)}
                />
              ))}
            </SearchSection>
          ) : null}

          {savedResults.length > 0 ? (
            <SearchSection label="Saved jobs">
              {savedResults.map((result, index) => (
                <SearchRow
                  key={result.id}
                  result={result}
                  isActive={appResults.length + index === selectedIndex}
                  onSelect={() => setSelectedIndex(appResults.length + index)}
                  onOpen={() => openResult(result)}
                />
              ))}
            </SearchSection>
          ) : null}

          {liveResults.length > 0 ? (
            <SearchSection label="Live jobs">
              {liveResults.map((result, index) => (
                <SearchRow
                  key={result.id}
                  result={result}
                  isActive={
                    appResults.length + savedResults.length + index ===
                    selectedIndex
                  }
                  onSelect={() =>
                    setSelectedIndex(
                      appResults.length + savedResults.length + index,
                    )
                  }
                  onOpen={() => openResult(result)}
                />
              ))}
            </SearchSection>
          ) : null}

          {isLiveLoading ? (
            <div className="flex items-center gap-3 px-3 py-2.5">
              <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-200" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-slate-200" />
                <div className="h-2.5 w-1/2 animate-pulse rounded-full bg-slate-100" />
              </div>
            </div>
          ) : null}

          {showEmptyState ? (
            <div className="px-3 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No matches for “{query.trim()}”
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Try a company name, role title, or a keyword from the job feed.
              </p>
            </div>
          ) : null}

          {!showEmptyState && results.length === 0 && !isLiveLoading ? (
            <div className="px-3 py-10 text-center">
              <p className="text-sm text-slate-500">
                Start typing to search your applications, saved jobs, and the
                live feed.
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-4 border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function SearchSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-1">
      <p className="px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
      <div>{children}</div>
    </div>
  );
}

function SearchRow({
  result,
  isActive,
  onSelect,
  onOpen,
}: {
  result: SearchResult;
  isActive: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={onSelect}
      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
        isActive ? "bg-blue-50" : "hover:bg-slate-50"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold ${result.accentClassName}`}
      >
        {result.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900">
          {result.title}
        </span>
        <span className="block truncate text-xs text-slate-400">
          {result.subtitle}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
        {result.typeLabel}
      </span>
    </button>
  );
}
