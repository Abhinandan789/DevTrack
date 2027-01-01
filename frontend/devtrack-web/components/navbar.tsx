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

const titles: Record<string, { title: string; dot: string }> = {
  "/dashboard": { title: "Overview", dot: "var(--accent)" },
  "/jobs": { title: "Discover Jobs", dot: "var(--blue)" },
  "/saved": { title: "Saved Jobs", dot: "var(--accent)" },
  "/applications": { title: "Applications", dot: "var(--emerald-solid)" },
  "/calendar": { title: "Calendar", dot: "var(--amber-solid)" },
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
        className="relative z-[201] w-full max-w-lg animate-[fade-up_160ms_ease] rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-6 shadow-[var(--shadow-elevated)]"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          aria-label="Close profile modal"
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] font-display text-2xl font-extrabold text-white">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
              Account
            </p>
            <h2 className="font-display mt-0.5 truncate text-2xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
              {name}
            </h2>
            <p className="truncate text-sm text-[var(--text-secondary)]">{email}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-[var(--bg-surface-2)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Primary email
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
              {email}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-surface-2)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Member since
            </p>
            <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
              {memberSince}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <Link
            href="/jobs?profile=1"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--cta-bg)] px-4 py-2 text-xs font-semibold text-[var(--cta-fg)] transition hover:bg-[var(--cta-hover)]"
          >
            <EditIcon className="h-3.5 w-3.5" />
            Edit quick-apply profile
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle showLabel />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-2 text-xs font-semibold text-[var(--rose)] transition hover:opacity-90"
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
      className="flex w-full max-w-md items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-4 py-2 text-sm transition focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-surface)] focus-within:ring-4 focus-within:ring-[var(--accent-soft)]"
    >
      <SearchIcon className="h-4 w-4 text-[var(--text-muted)]" />
      <input
        type="search"
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        placeholder="Search jobs, companies..."
        aria-label="Search jobs"
        className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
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
  const meta = titles[pathname] ?? { title: "DevTrack", dot: "var(--accent)" };
  const user = getUser();

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-3.5 py-3 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onMenuToggle}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
              aria-label="Open navigation"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white lg:hidden">
              <BrandMark className="h-4 w-4" />
            </span>

            <h1 className="font-display truncate text-lg font-extrabold tracking-[-0.03em] text-[var(--text-primary)] sm:text-xl">
              {meta.title}
              <span style={{ color: meta.dot }}>.</span>
            </h1>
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] lg:hidden"
            >
              <SearchIcon className="h-4 w-4" />
            </button>

            <ThemeToggle className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={onOpenCommand}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] xl:inline-flex"
            >
              <CommandIcon className="h-3.5 w-3.5" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              aria-label="Open profile menu"
              className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] sm:pl-1 sm:pr-3"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-white">
                {user?.initials ?? "D"}
              </span>
              <span className="hidden max-w-[110px] truncate sm:inline">
                {user?.name ?? "Account"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile visible search bar */}
        <div className="mt-2.5 md:hidden">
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
