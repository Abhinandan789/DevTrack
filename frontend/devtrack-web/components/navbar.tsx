"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { ThemeToggle } from "@/components/theme-provider";
import {
  BrandMark,
  CloseIcon,
  CommandIcon,
  EditIcon,
  LogOutIcon,
  MenuIcon,
  SearchIcon,
} from "@/components/ui/icons";
import { useAuth } from "@/hooks/useAuth";

const titles: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Overview", subtitle: "Pipeline health & daily momentum" },
  "/jobs": { title: "Discover Jobs", subtitle: "Split-pane triage across live feeds" },
  "/saved": { title: "Saved Jobs", subtitle: "Your active shortlist" },
  "/applications": { title: "Applications", subtitle: "Table, board & interview drawer" },
  "/calendar": { title: "Calendar", subtitle: "Timezone-safe interview schedule" },
};

type NavbarProps = {
  onMenuToggle?: () => void;
  onOpenCommand?: () => void;
  isProfileOpen: boolean;
  setIsProfileOpen: (open: boolean) => void;
};

type ProfileModalProps = {
  isOpen: boolean;
  name: string;
  email: string;
  initials: string;
  createdAt?: string | null;
  onClose: () => void;
  onLogout: () => void;
};

export function ProfileModal({
  isOpen,
  name,
  email,
  initials,
  createdAt,
  onClose,
  onLogout,
}: ProfileModalProps) {
  const [mounted, setMounted] = useState(false);

  const memberSince = useMemo(() => {
    if (!createdAt) {
      return "—";
    }

    const parsed = new Date(createdAt);
    if (Number.isNaN(parsed.getTime())) {
      return "—";
    }

    return new Intl.DateTimeFormat("en", {
      month: "short",
      year: "numeric",
    }).format(parsed);
  }, [createdAt]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close profile modal"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-[201] w-full max-w-lg animate-[fade-up_160ms_ease] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-6 shadow-[var(--shadow-elevated)]"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          aria-label="Close profile modal"
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-xl font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Account
            </p>
            <h2 className="mt-0.5 truncate text-xl font-semibold text-[var(--text-primary)]">
              {name}
            </h2>
            <p className="truncate text-sm text-[var(--text-secondary)]">{email}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Primary email
            </p>
            <p className="mt-1.5 truncate text-sm font-medium text-[var(--text-primary)]">
              {email}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Member since
            </p>
            <p className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">
              {memberSince}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <Link
            href="/jobs?profile=1"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent)] transition hover:opacity-90"
          >
            <EditIcon className="h-3.5 w-3.5" />
            Edit quick-apply profile
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle showLabel />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2 text-xs font-medium text-[var(--rose)] transition hover:opacity-90"
            >
              <LogOutIcon className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function NavbarSearchForm() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (pathname === "/jobs") {
      setSearchQuery(searchParams.get("keyword") ?? "");
    }
  }, [pathname, searchParams]);

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/jobs?keyword=${encodeURIComponent(trimmed)}` : "/jobs");
  }

  return (
    <form
      onSubmit={handleSearchSubmit}
      className="flex w-full max-w-md items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-1.5 text-sm transition focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-soft)]"
    >
      <SearchIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      <input
        type="search"
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        placeholder="Search jobs, companies..."
        aria-label="Search jobs"
        className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none sm:text-sm"
      />
    </form>
  );
}

export function Navbar({
  onMenuToggle,
  onOpenCommand,
  isProfileOpen,
  setIsProfileOpen,
}: NavbarProps) {
  const { user: currentUser, getUser, logout } = useAuth();
  const pathname = usePathname();
  const meta = titles[pathname] ?? { title: "DevTrack", subtitle: "Job workspace" };
  const user = getUser();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-3 py-2.5 backdrop-blur-md sm:px-5 lg:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onMenuToggle}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
              aria-label="Open navigation"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white lg:hidden">
              <BrandMark className="h-4 w-4" />
            </span>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                {meta.title}
              </h1>
              <p className="hidden truncate text-[11px] text-[var(--text-muted)] sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="hidden flex-1 items-center justify-center px-4 md:flex">
            <Suspense fallback={null}>
              <NavbarSearchForm />
            </Suspense>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Open command palette"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 text-xs text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] lg:hidden"
            >
              <SearchIcon className="h-3.5 w-3.5" />
            </button>

            <ThemeToggle className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={onOpenCommand}
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 text-xs text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] xl:inline-flex"
            >
              <CommandIcon className="h-3 w-3" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              aria-label="Open profile menu"
              className="flex h-8 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] pl-1 pr-2.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)] text-[10px] font-semibold text-white">
                {user?.initials ?? "D"}
              </span>
              <span className="hidden max-w-[110px] truncate sm:inline">
                {user?.name ?? "Account"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile visible search bar (matches Figma mobile frame 05) */}
        <div className="mt-2 md:hidden">
          <Suspense fallback={null}>
            <NavbarSearchForm />
          </Suspense>
        </div>
      </header>

      <ProfileModal
        isOpen={isProfileOpen}
        name={user?.name ?? "DevTrack user"}
        email={user?.email || "No email available"}
        initials={user?.initials ?? "D"}
        createdAt={currentUser?.createdAt ?? null}
        onClose={() => setIsProfileOpen(false)}
        onLogout={logout}
      />
    </>
  );
}
