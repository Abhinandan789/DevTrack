"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ThemeToggle } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  ArrowRightIcon,
  BrandMark,
  BriefcaseIcon,
  CalendarIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
} from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { login } from "@/services/authService";
import { sanitizeRedirectPath } from "@/utils/auth";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const canSubmit = Boolean(email.trim() && password);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      await login(email, password);
      const redirectTarget =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("redirect")
          : null;
      const safeRedirect = sanitizeRedirectPath(redirectTarget);

      showToast({
        title: "Welcome back",
        description: "Signed in to DevTrack.",
        variant: "success",
      });
      router.push(safeRedirect);
    } catch (submitError) {
      const nextError =
        submitError instanceof Error
          ? submitError.message
          : "Unable to login right now.";

      setError(nextError);
      showToast({
        title: "Login failed",
        description: nextError,
        variant: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean top bar (Pipwire / Miro / Jobright energy) */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/login" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
            <BrandMark className="h-5 w-5" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-[-0.03em]">
            DevTrack<span className="text-[var(--accent)]">.</span>
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <ThemeToggle showLabel />
          <Link href="/register">
            <Button variant="primary" size="sm">
              Create account
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.15fr_0.85fr] lg:pt-14">
        {/* Bold Expressive Hero Side */}
        <div className="space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] shadow-[var(--shadow-card)]">
            <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              New
            </span>
            <span>Split-pane job triage &amp; Kanban board</span>
          </div>

          <div className="space-y-5">
            <h1 className="font-display text-5xl font-extrabold leading-[0.98] tracking-[-0.045em] text-[var(--text-primary)] sm:text-6xl lg:text-[68px]">
              Give your job search wings
              <span className="text-[var(--accent)]">.</span>
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-[var(--text-secondary)]">
              Welcome back. Pick up right where you left off across live remote
              feeds, your Kanban board, and upcoming interviews.
            </p>
          </div>

          {/* Bright Playful Color-Blocked Feature Cards (Clay / Miro inspired) */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--blue-border)] bg-[var(--tint-blue)] p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--blue)] text-white">
                <BriefcaseIcon className="h-4 w-4" />
              </span>
              <p className="font-display mt-3 text-sm font-bold text-[var(--text-primary)]">
                4 live feeds
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Remote OK, Remotive, Arbeitnow &amp; Adzuna
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--emerald-border)] bg-[var(--tint-emerald)] p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--emerald-solid)] text-[#052e1e]">
                <LayersIcon className="h-4 w-4" />
              </span>
              <p className="font-display mt-3 text-sm font-bold text-[var(--text-primary)]">
                Kanban flow
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Drag roles from Applied to Offer
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--amber-border)] bg-[var(--tint-amber)] p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--amber-solid)] text-[#111111]">
                <CalendarIcon className="h-4 w-4" />
              </span>
              <p className="font-display mt-3 text-sm font-bold text-[var(--text-primary)]">
                Safe dates
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                All-day .ics export without TZ shift
              </p>
            </div>
          </div>
        </div>

        {/* Crisp Login Card */}
        <div className="mx-auto w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-card-hover)] sm:p-8">
          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
              Welcome back<span className="text-[var(--accent)]">.</span>
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Sign in to open your DevTrack workspace.
            </p>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <label
                className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]"
                htmlFor="email"
              >
                Email
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]"
                htmlFor="password"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <p className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--rose)]">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="mt-2 w-full"
              disabled={isLoading || !canSubmit}
            >
              {isLoading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/40 border-t-current" />
              ) : null}
              {isLoading ? "Signing in..." : "Sign in"}
              {!isLoading ? <ArrowRightIcon className="h-4 w-4" /> : null}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            New to DevTrack?{" "}
            <Link
              href="/register"
              className="font-bold text-[var(--accent)] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
