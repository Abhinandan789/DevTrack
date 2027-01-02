"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useTheme } from "@/components/theme-provider";
import {
  ArrowRightIcon,
  BookmarkIcon,
  BriefcaseIcon,
  CalendarIcon,
  CloseIcon,
  EditIcon,
  HomeIcon,
  LayersIcon,
  MailIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
} from "@/components/ui/icons";
import {
  buildSavedSearchHref,
  getSavedSearches,
  type SavedSearch,
} from "@/services/searchService";

type CommandPaletteProps = {
  isOpen: boolean;
  onClose: () => void;
};

type CommandItem = {
  id: string;
  label: string;
  hint?: string;
  group: "Navigate" | "Actions" | "Saved searches";
  icon: typeof HomeIcon;
  onSelect: () => void;
};

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setQuery("");
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => inputRef.current?.focus(), 10);

    void getSavedSearches()
      .then(setSavedSearches)
      .catch(() => {
        // Non-blocking inside command palette.
      });

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const trimmed = query.trim();
    const base: CommandItem[] = [
      {
        id: "nav-dashboard",
        label: "Overview Dashboard",
        hint: "Home",
        group: "Navigate",
        icon: HomeIcon,
        onSelect: () => router.push("/dashboard"),
      },
      {
        id: "nav-jobs",
        label: "Discover Jobs",
        hint: "Split triage",
        group: "Navigate",
        icon: BriefcaseIcon,
        onSelect: () => router.push("/jobs"),
      },
      {
        id: "nav-saved",
        label: "Saved Jobs",
        hint: "Shortlist",
        group: "Navigate",
        icon: BookmarkIcon,
        onSelect: () => router.push("/saved"),
      },
      {
        id: "nav-applications",
        label: "Applications",
        hint: "Table & Board",
        group: "Navigate",
        icon: LayersIcon,
        onSelect: () => router.push("/applications"),
      },
      {
        id: "nav-imports",
        label: "Inbound Imports",
        hint: "Email queue",
        group: "Navigate",
        icon: MailIcon,
        onSelect: () => router.push("/imports"),
      },
      {
        id: "nav-calendar",
        label: "Interview Calendar",
        hint: "Month view",
        group: "Navigate",
        icon: CalendarIcon,
        onSelect: () => router.push("/calendar"),
      },
      {
        id: "action-profile",
        label: "Edit quick-apply profile",
        hint: "Resume & cover letter",
        group: "Actions",
        icon: EditIcon,
        onSelect: () => router.push("/jobs?profile=1"),
      },
      {
        id: "action-theme",
        label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
        hint: "Theme",
        group: "Actions",
        icon: theme === "dark" ? SunIcon : MoonIcon,
        onSelect: () => toggleTheme(),
      },
    ];

    const searchItems: CommandItem[] = savedSearches.map((search) => ({
      id: `saved-${search.id}`,
      label: search.name,
      hint: search.keyword
        ? `"${search.keyword}"${search.techOnly ? "" : " · All roles"}`
        : search.techOnly
          ? "Tech only"
          : "All roles",
      group: "Saved searches",
      icon: SearchIcon,
      onSelect: () => router.push(buildSavedSearchHref(search)),
    }));

    const all = [...base, ...searchItems];
    const filtered = trimmed
      ? all.filter((item) =>
          `${item.label} ${item.hint ?? ""} ${item.group}`
            .toLowerCase()
            .includes(trimmed.toLowerCase()),
        )
      : all;

    if (trimmed) {
      filtered.unshift({
        id: "search-jobs-now",
        label: `Search jobs for "${trimmed}"`,
        hint: "Discover",
        group: "Actions",
        icon: SearchIcon,
        onSelect: () => router.push(`/jobs?keyword=${encodeURIComponent(trimmed)}`),
      });
    }

    return filtered;
  }, [query, router, savedSearches, theme, toggleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0,
        );
      } else if (event.key === "Enter" && items[activeIndex]) {
        event.preventDefault();
        items[activeIndex].onSelect();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, isOpen, items, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[260] flex items-start justify-center p-4 pt-[12vh]">
      <button
        type="button"
        aria-label="Close command palette"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-[261] w-full max-w-lg animate-[fade-up_140ms_ease] overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]"
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <SearchIcon className="h-4 w-4 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Jump to a page, search jobs, or switch theme..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2">
          {items.map((item, index) => {
            const Icon = item.icon;
            const isActive = index === activeIndex;

            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  isActive
                    ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                    }`}
                  />
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {item.hint ? (
                    <span className="text-xs text-[var(--text-muted)]">{item.hint}</span>
                  ) : null}
                  {isActive ? (
                    <ArrowRightIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
                  ) : null}
                </span>
              </button>
            );
          })}
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
              No matching commands.
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <span>Use ↑ ↓ to navigate · Enter to select</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
