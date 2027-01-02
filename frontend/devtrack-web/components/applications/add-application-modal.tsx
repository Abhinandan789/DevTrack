"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CloseIcon, PlusIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  applicationPlatformOptions,
  applicationStatusOptions,
  createApplication,
  type Application,
  type ApplicationStatus,
} from "@/services/applicationService";

type AddApplicationModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (application: Application) => void;
  onError: (message: string) => void;
};

function getLocalTodayInput() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function AddApplicationModal({
  isOpen,
  onClose,
  onCreated,
  onError,
}: AddApplicationModalProps) {
  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<string>("Manual");
  const [status, setStatus] = useState<ApplicationStatus>(0);
  const [location, setLocation] = useState("Remote");
  const [appliedAt, setAppliedAt] = useState(getLocalTodayInput);
  const [interviewDate, setInterviewDate] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setAppliedAt(getLocalTodayInput());

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const canSubmit = Boolean(company.trim() && title.trim() && !isSubmitting);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createApplication({
        company: company.trim(),
        title: title.trim(),
        source: platform,
        location: location.trim() || "Not specified",
        url: url.trim(),
        status,
        appliedAt: appliedAt ? `${appliedAt}T12:00:00Z` : undefined,
        interviewDate: status === 1 && interviewDate ? interviewDate : undefined,
        notes: notes.trim() || undefined,
      });

      onCreated(created);
      setCompany("");
      setTitle("");
      setPlatform("Manual");
      setStatus(0);
      setLocation("Remote");
      setAppliedAt(getLocalTodayInput());
      setInterviewDate("");
      setUrl("");
      setNotes("");
      onClose();
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "Unable to create application right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close add application modal"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-sm"
      />
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-app-title"
        className="relative z-[221] flex max-h-[90vh] w-full max-w-xl animate-[fade-up_160ms_ease] flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
              Manual entry
            </p>
            <h2
              id="add-app-title"
              className="font-display mt-0.5 text-xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]"
            >
              Add application<span className="text-[var(--accent)]">.</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-company"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Company *
              </label>
              <Input
                id="manual-company"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                placeholder="e.g. Stripe"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="manual-title"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Role / Title *
              </label>
              <Input
                id="manual-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Backend Engineer"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-platform"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Platform
              </label>
              <select
                id="manual-platform"
                value={platform}
                onChange={(event) => setPlatform(event.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                {applicationPlatformOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-status"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Stage
              </label>
              <select
                id="manual-status"
                value={status}
                onChange={(event) =>
                  setStatus(Number(event.target.value) as ApplicationStatus)
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                {applicationStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-applied-date"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Applied date
              </label>
              <Input
                id="manual-applied-date"
                type="date"
                value={appliedAt}
                onChange={(event) => setAppliedAt(event.target.value)}
              />
            </div>
          </div>

          {status === 1 ? (
            <div className="space-y-1.5">
              <label
                htmlFor="manual-interview-date"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Interview date (All day)
              </label>
              <Input
                id="manual-interview-date"
                type="date"
                value={interviewDate}
                onChange={(event) => setInterviewDate(event.target.value)}
              />
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-location"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Location
              </label>
              <Input
                id="manual-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Remote / Bengaluru / NYC"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="manual-url"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Job URL (optional)
              </label>
              <Input
                id="manual-url"
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="manual-notes"
              className="text-xs font-semibold text-[var(--text-secondary)]"
            >
              Notes
            </label>
            <textarea
              id="manual-notes"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Referral contact, assessment link, compensation notes..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:ring-4 focus:ring-[var(--accent-soft)]"
            />
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-6 py-3.5">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={!canSubmit}>
            <PlusIcon className="h-3.5 w-3.5" />
            {isSubmitting ? "Adding..." : "Add application"}
          </Button>
        </div>
      </form>
    </div>
  );
}
