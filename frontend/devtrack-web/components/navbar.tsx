"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

import { useAuth } from "@/hooks/useAuth";

import { GlobalSearch } from "@/components/global-search";

const titles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/jobs": "Jobs",
  "/saved": "Saved Jobs",
  "/applications": "Applications",
  "/calendar": "Calendar",
};

type NavbarProps = {
  onMenuToggle?: () => void;
};

type ProfileModalProps = {
  isOpen: boolean;
  name: string;
  email: string;
  initials: string;
  onClose: () => void;
  onLogout: () => void;
};

function ProfileModal({
  isOpen,
  name,
  email,
  initials,
  onClose,
  onLogout,
}: ProfileModalProps) {
  const [mounted, setMounted] = useState(false);

  const memberSince = useMemo(
    () =>
      new Intl.DateTimeFormat("en", {
        month: "short",
        year: "numeric",
      }).format(new Date()),
    [],
  );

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
        className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
      />
      <div className="relative z-[201] w-full max-w-xl rounded-[30px] border border-white/70 bg-white/95 p-7 shadow-2xl shadow-slate-900/15 backdrop-blur">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close profile modal"
        >
          x
        </button>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[30px] bg-gradient-to-br from-blue-600 to-indigo-600 text-3xl font-semibold text-white shadow-lg shadow-blue-200/60">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-slate-400">
              Profile
            </p>
            <h2 className="mt-2 truncate text-3xl font-semibold text-slate-950">
              {name}
            </h2>
            <p className="mt-2 truncate text-sm text-slate-500">{email}</p>
          </div>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <div className="rounded-[22px] bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
              Email
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{email}</p>
            <p className="mt-1 text-sm text-slate-500">Primary account login</p>
          </div>
          <div className="rounded-[22px] bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
              Status
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-900">Active</p>
            <p className="mt-1 text-sm text-slate-500">Member since {memberSince}</p>
          </div>
        </div>

        <div className="mt-7 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            Logout
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function Navbar({ onMenuToggle }: NavbarProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const { getUser, logout } = useAuth();
  const pathname = usePathname();
  const title = titles[pathname] ?? "DevTrack";
  const user = getUser();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsGlobalSearchOpen((current) => !current);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header className="relative z-30 overflow-visible rounded-[22px] border border-white/70 bg-white/85 px-3.5 py-3 shadow-md shadow-slate-200/70 backdrop-blur sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onMenuToggle}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-600 shadow-sm transition hover:bg-white xl:hidden"
              aria-label="Open navigation"
            >
              <span className="space-y-1">
                <span className="block h-0.5 w-4 rounded-full bg-current" />
                <span className="block h-0.5 w-4 rounded-full bg-current" />
                <span className="block h-0.5 w-4 rounded-full bg-current" />
              </span>
            </button>

            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-400">
                DevTrack
              </p>
              <h1 className="mt-1 truncate text-lg font-semibold text-slate-950 sm:text-xl">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex min-w-[220px] flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => setIsGlobalSearchOpen(true)}
              className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-sm text-slate-400 transition hover:border-blue-200 hover:bg-white"
              aria-label="Search jobs, companies, applications"
            >
              <svg
                className="h-4 w-4 shrink-0 text-slate-400"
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
              <span className="flex-1 truncate text-left">
                Search jobs, companies, activity
              </span>
              <kbd className="hidden shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-400 sm:flex">
                ⌘K
              </kbd>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsProfileOpen(true)}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/95 px-2.5 py-2 text-sm text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-white"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-semibold text-white">
              {user?.initials ?? "D"}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-[140px] truncate font-medium text-slate-900">
                {user?.name ?? "DevTrack user"}
              </span>
              <span className="block max-w-[160px] truncate text-xs text-slate-400">
                {user?.email || "View profile"}
              </span>
            </span>
          </button>
        </div>
      </header>

      <ProfileModal
        isOpen={isProfileOpen}
        name={user?.name ?? "DevTrack user"}
        email={user?.email || "No email available"}
        initials={user?.initials ?? "D"}
        onClose={() => setIsProfileOpen(false)}
        onLogout={logout}
      />

      {isGlobalSearchOpen ? (
        <GlobalSearch onClose={() => setIsGlobalSearchOpen(false)} />
      ) : null}
    </>
  );
}
