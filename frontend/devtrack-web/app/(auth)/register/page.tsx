"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ThemeToggle } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  BrandMark,
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
} from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { register } from "@/services/authService";

type FormErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  form?: string;
};

const invalidInputClassName =
  "border-[var(--rose)] focus:border-[var(--rose)] focus:ring-[var(--rose-soft)]";

export default function RegisterPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);

  const canSubmit = useMemo(
    () => Boolean(name && email && password && confirmPassword),
    [confirmPassword, email, name, password],
  );

  function validate() {
    const nextErrors: FormErrors = {};

    if (!name.trim()) {
      nextErrors.name = "Name is required.";
    }
    if (!email.trim()) {
      nextErrors.email = "Email is required.";
    }
    if (!password) {
      nextErrors.password = "Password is required.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirm your password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validate()) {
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      await register({ name, email, password });
      showToast({
        title: "Account created",
        description: "You can sign in and start tracking jobs now.",
        variant: "success",
      });
      router.push("/login");
    } catch (submitError) {
      const message =
        submitError instanceof Error
          ? submitError.message
          : "Unable to create your account right now.";

      setErrors({ form: message });
      showToast({
        title: "Registration failed",
        description: message,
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
            Set up your personal pipeline in under a minute.
          </h2>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            Save roles from four live remote job feeds, upload your resume once,
            and never lose track of an interview or follow-up.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-[var(--text-secondary)]">
            {[
              "HttpOnly cookie authentication — zero tokens in localStorage",
              "Resume upload with smart profile auto-fill",
              "Follow-up nudges after 7 days with no reply",
              "Dark Graphite & Crisp Light themes built in",
            ].map((point) => (
              <li key={point} className="flex items-center gap-2.5">
                <CheckCircleIcon className="h-4 w-4 text-[var(--emerald)]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          DevTrack Graphite · Free &amp; open job search workspace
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
              Create account
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Start saving roles and tracking your progress.
            </p>
          </div>

          <form
            className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]"
            onSubmit={handleSubmit}
          >
            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-[var(--text-secondary)]"
                htmlFor="name"
              >
                Name
              </label>
              <Input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                className={errors.name ? invalidInputClassName : ""}
              />
              {errors.name ? (
                <p className="text-xs text-[var(--rose)]">{errors.name}</p>
              ) : null}
            </div>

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
                aria-invalid={Boolean(errors.email)}
                className={errors.email ? invalidInputClassName : ""}
              />
              {errors.email ? (
                <p className="text-xs text-[var(--rose)]">{errors.email}</p>
              ) : null}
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
                  placeholder="Create a password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.password)}
                  className={`pr-10 ${errors.password ? invalidInputClassName : ""}`}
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
              {errors.password ? (
                <p className="text-xs text-[var(--rose)]">{errors.password}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-[var(--text-secondary)]"
                htmlFor="confirmPassword"
              >
                Confirm password
              </label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  className={`pr-10 ${errors.confirmPassword ? invalidInputClassName : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((current) => !current)}
                  aria-label={
                    showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.confirmPassword ? (
                <p className="text-xs text-[var(--rose)]">{errors.confirmPassword}</p>
              ) : null}
            </div>

            {errors.form ? (
              <p className="rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-2 text-xs font-medium text-[var(--rose)]">
                {errors.form}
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
              {isLoading ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          <p className="text-center text-xs text-[var(--text-secondary)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--accent)] hover:underline"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
