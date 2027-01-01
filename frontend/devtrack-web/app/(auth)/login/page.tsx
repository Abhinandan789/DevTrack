"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ThemeToggle } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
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
    <div className="grid min-h-screen bg-[var(--bg-canvas)] lg:grid-cols-[1.05fr_1fr]">
      {/* Brand showcase panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-10 lg:flex">
        <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
            <BrandMark className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">DevTrack</p>
            <p className="text-[11px] text-[var(--text-muted)]">Job Search Workspace</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Every role, application, and interview in one calm workspace.
          </h2>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            Triage live tech listings in split view, move candidates through your
            Kanban pipeline, and export timezone-safe interviews.
          </p>

          <div className="space-y-3 pt-2">
            {[
              {
                Icon: BriefcaseIcon,
                title: "Split-pane job triage",
                desc: "Remote OK, Remotive, Arbeitnow & Adzuna in one queue.",
              },
              {
                Icon: LayersIcon,
                title: "Table + Kanban board",
                desc: "Drag roles across Applied, Interview, Offer & Rejected.",
              },
              {
                Icon: CalendarIcon,
                title: "All-day interview calendar",
                desc: "Timezone-safe VALUE=DATE schedule with .ics export.",
              },
            ].map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          DevTrack Graphite · Built for focused engineering job searches
        </p>
      </div>

      {/* Form side */}
      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeToggle showLabel />
        </div>

        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
                <BrandMark className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                DevTrack
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Sign in
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Continue tracking your shortlist and applications.
            </p>
          </div>

          <form
            className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]"
            onSubmit={handleSubmit}
          >
            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-[var(--text-secondary)]"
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
                className="text-xs font-medium text-[var(--text-secondary)]"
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
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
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
              <p className="rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-2 text-xs font-medium text-[var(--rose)]">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={isLoading || !canSubmit}
            >
              {isLoading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : null}
              {isLoading ? "Signing in..." : "Login"}
            </Button>
          </form>

          <p className="text-center text-xs text-[var(--text-secondary)]">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-[var(--accent)] hover:underline"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
