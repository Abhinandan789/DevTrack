"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ThemeToggle } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  ArrowRightIcon,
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
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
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
          <Link href="/login">
            <Button variant="secondary" size="sm">
              Sign in
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:pt-12">
        <div className="space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--emerald-border)] bg-[var(--tint-emerald)] px-3 py-1 text-xs font-semibold text-[var(--emerald)]">
            Free personal workspace
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-5xl font-extrabold leading-[0.98] tracking-[-0.045em] text-[var(--text-primary)] sm:text-6xl">
              Track every role without the chaos
              <span className="text-[var(--accent)]">.</span>
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-[var(--text-secondary)]">
              One bright, focused home for job discovery, resume prep, follow-up
              nudges, and interview scheduling.
            </p>
          </div>

          <ul className="space-y-3 pt-1 text-sm font-medium text-[var(--text-primary)]">
            {[
              { text: "HttpOnly cookie auth — secure by default", color: "text-[var(--blue)]" },
              { text: "Upload your resume once and auto-fill profile fields", color: "text-[var(--accent)]" },
              { text: "7-day follow-up reminders so nothing slips", color: "text-[var(--amber-solid)]" },
              { text: "Crisp Light & warm Obsidian Dark themes included", color: "text-[var(--emerald-solid)]" },
            ].map((item) => (
              <li key={item.text} className="flex items-center gap-3">
                <CheckCircleIcon className={`h-5 w-5 ${item.color}`} />
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-card-hover)] sm:p-8">
          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
              Create account<span className="text-[var(--accent)]">.</span>
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Get started in under a minute.
            </p>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <label
                className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]"
                htmlFor="name"
              >
                Name
              </label>
              <Input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Jordan Rivera"
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                className={errors.name ? invalidInputClassName : ""}
              />
              {errors.name ? (
                <p className="text-xs font-semibold text-[var(--rose)]">{errors.name}</p>
              ) : null}
            </div>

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
                aria-invalid={Boolean(errors.email)}
                className={errors.email ? invalidInputClassName : ""}
              />
              {errors.email ? (
                <p className="text-xs font-semibold text-[var(--rose)]">{errors.email}</p>
              ) : null}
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
                  placeholder="Create a password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.password)}
                  className={`pr-11 ${errors.password ? invalidInputClassName : ""}`}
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
              {errors.password ? (
                <p className="text-xs font-semibold text-[var(--rose)]">{errors.password}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]"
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
                  className={`pr-11 ${errors.confirmPassword ? invalidInputClassName : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((current) => !current)}
                  aria-label={
                    showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.confirmPassword ? (
                <p className="text-xs font-semibold text-[var(--rose)]">
                  {errors.confirmPassword}
                </p>
              ) : null}
            </div>

            {errors.form ? (
              <p className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--rose)]">
                {errors.form}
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
              {isLoading ? "Creating account..." : "Create account"}
              {!isLoading ? <ArrowRightIcon className="h-4 w-4" /> : null}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-[var(--accent)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
