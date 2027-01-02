"use client";

import { useEffect, useState, type DragEvent } from "react";

import { Button } from "@/components/ui/button";
import { CloseIcon, MailIcon, UploadIcon } from "@/components/ui/icons";
import {
  applicationPlatformOptions,
  applicationStatusOptions,
  getApplicationStatusMeta,
  importEmailApplications,
  previewEmailImport,
  type ApplicationStatus,
  type EmailApplicationRow,
  type EmailImportPreviewResponse,
  type EmailImportResultResponse,
} from "@/services/applicationService";
import { toDateOnlyInput } from "@/utils/date";

type EmlImportModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onImported: (result: EmailImportResultResponse) => void;
  onError: (message: string) => void;
};

function getConfidenceBadgeClass(level: EmailApplicationRow["confidenceLevel"]) {
  if (level === "High") {
    return "border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]";
  }
  if (level === "Medium") {
    return "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]";
  }
  return "border border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose)]";
}

function isRowReady(row: EmailApplicationRow) {
  return Boolean(row.company.trim() && row.title.trim());
}

export function EmlImportModal({
  isOpen,
  onClose,
  onImported,
  onError,
}: EmlImportModalProps) {
  const [preview, setPreview] = useState<EmailImportPreviewResponse | null>(null);
  const [rows, setRows] = useState<EmailApplicationRow[]>([]);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [fileSummary, setFileSummary] = useState("");

  useEffect(() => {
    if (!isOpen) {
      return;
    }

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

  function reset() {
    setPreview(null);
    setRows([]);
    setSelectedRows(new Set());
    setFileSummary("");
  }

  async function processFiles(fileList: File[]) {
    const validFiles = fileList.filter((file) => {
      const lower = file.name.toLowerCase();
      return lower.endsWith(".eml") || lower.endsWith(".txt");
    });

    if (validFiles.length === 0) {
      onError("Please drop one or more .eml email files.");
      return;
    }

    if (validFiles.length > 20) {
      onError("You can parse up to 20 .eml files at a time.");
      return;
    }

    setIsParsing(true);
    setFileSummary(
      validFiles.length === 1
        ? validFiles[0].name
        : `${validFiles.length} email files`,
    );

    try {
      const nextPreview = await previewEmailImport(validFiles);
      setPreview(nextPreview);
      setRows(nextPreview.rows);
      // Pre-select only ready, forward/new, non-conflict, non-duplicate, Medium/High confidence rows.
      const defaultSelected = new Set(
        nextPreview.rows
          .filter(
            (row) =>
              isRowReady(row) &&
              row.action !== "Skip" &&
              row.action !== "Conflict" &&
              !row.isConflict &&
              !row.isDuplicate &&
              row.confidenceLevel !== "Low",
          )
          .map((row) => row.rowNumber),
      );
      setSelectedRows(defaultSelected);
    } catch (error) {
      reset();
      onError(
        error instanceof Error ? error.message : "Unable to parse .eml file(s).",
      );
    } finally {
      setIsParsing(false);
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const dropped = Array.from(event.dataTransfer.files);
    if (dropped.length > 0) {
      void processFiles(dropped);
    }
  }

  function updateRow(
    rowNumber: number,
    patch: Partial<EmailApplicationRow>,
  ) {
    setRows((current) =>
      current.map((row) => {
        if (row.rowNumber !== rowNumber) {
          return row;
        }
        const next = { ...row, ...patch };
        next.error = isRowReady(next)
          ? null
          : "Company and Role/Title are required.";
        return next;
      }),
    );
  }

  async function handleConfirmImport() {
    const rowsToImport = rows.filter(
      (row) => selectedRows.has(row.rowNumber) && isRowReady(row),
    );
    if (rowsToImport.length === 0) {
      return;
    }

    setIsImporting(true);
    try {
      const result = await importEmailApplications(rowsToImport);
      onImported(result);
      reset();
      onClose();
    } catch (error) {
      onError(
        error instanceof Error ? error.message : "Unable to import emails.",
      );
    } finally {
      setIsImporting(false);
    }
  }

  const readySelectedRows = rows.filter(
    (row) =>
      selectedRows.has(row.rowNumber) &&
      isRowReady(row) &&
      row.action !== "Conflict",
  );
  const readySelectedCount = readySelectedRows.length;
  const selectedUpdateCount = readySelectedRows.filter(
    (row) => row.action === "Update",
  ).length;
  const selectedCreateCount = readySelectedRows.filter(
    (row) => row.action !== "Update",
  ).length;

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close .eml import modal"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eml-import-title"
        className="relative z-[221] flex max-h-[90vh] w-full max-w-3xl animate-[fade-up_160ms_ease] flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
              Email parser preview
            </p>
            <h2
              id="eml-import-title"
              className="font-display mt-0.5 text-xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]"
            >
              Import from .eml<span className="text-[var(--accent)]">.</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Drop saved Naukri, Wellfound, LinkedIn, Greenhouse, Lever, Workday, or Ashby emails. Edit any field inline before saving.
            </p>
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
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                : "border-[var(--border-strong)] bg-[var(--bg-surface-2)]"
            }`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent)]">
              <MailIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {isDragging
                  ? "Drop .eml files here"
                  : "Drag & drop .eml email files"}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Gmail: open email → ⋮ → Download message · Up to 20 files, 5 MB each (25 MB total)
              </p>
            </div>
            <label
              htmlFor="eml-file-input"
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--cta-bg)] px-4 py-2 text-xs font-semibold text-[var(--cta-fg)] transition hover:bg-[var(--cta-hover)] ${
                isParsing ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <UploadIcon className="h-3.5 w-3.5" />
              {isParsing
                ? "Parsing email(s)..."
                : fileSummary
                  ? `Replace ${fileSummary}`
                  : "Browse .eml files"}
            </label>
            <input
              id="eml-file-input"
              type="file"
              accept=".eml,.txt,message/rfc822"
              multiple
              className="sr-only"
              disabled={isParsing}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                if (files.length > 0) {
                  void processFiles(files);
                }
                event.target.value = "";
              }}
            />
          </div>

          {preview ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full border border-[var(--emerald-border)] bg-[var(--emerald-soft)] px-2.5 py-1 text-[var(--emerald)]">
                  {preview.validNewRows} new
                </span>
                {preview.updateRows > 0 ? (
                  <span className="rounded-full border border-[var(--blue-border)] bg-[var(--blue-soft)] px-2.5 py-1 text-[var(--blue)]">
                    {preview.updateRows} update{preview.updateRows === 1 ? "" : "s"}
                  </span>
                ) : null}
                {preview.conflictRows > 0 ? (
                  <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1 text-[var(--rose)]">
                    {preview.conflictRows} conflict{preview.conflictRows === 1 ? "" : "s"}
                  </span>
                ) : null}
                <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-1 text-[var(--amber)]">
                  {preview.duplicateRows} duplicate{preview.duplicateRows === 1 ? "" : "s"}
                </span>
                {preview.lowConfidenceRows > 0 ? (
                  <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1 text-[var(--rose)]">
                    {preview.lowConfidenceRows} low confidence
                  </span>
                ) : null}
                {preview.invalidRows > 0 ? (
                  <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1 text-[var(--rose)]">
                    {preview.invalidRows} need{preview.invalidRows === 1 ? "s" : ""} edit
                  </span>
                ) : null}
              </div>

              <div className="space-y-3">
                {rows.map((row) => {
                  const isChecked = selectedRows.has(row.rowNumber);
                  const ready = isRowReady(row);
                  const statusMeta = getApplicationStatusMeta(row.status);
                  const platformChoices = applicationPlatformOptions.includes(
                    row.sourcePlatform as (typeof applicationPlatformOptions)[number],
                  )
                    ? applicationPlatformOptions
                    : ([row.sourcePlatform, ...applicationPlatformOptions] as const);

                  return (
                    <div
                      key={row.rowNumber}
                      className={`rounded-2xl border p-3.5 transition ${
                        isChecked && ready
                          ? "border-[var(--accent-border)] bg-[var(--bg-surface)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-90"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!ready}
                          aria-label={`Select ${row.fileName}`}
                          onChange={() =>
                            setSelectedRows((current) => {
                              const next = new Set(current);
                              if (next.has(row.rowNumber)) {
                                next.delete(row.rowNumber);
                              } else {
                                next.add(row.rowNumber);
                              }
                              return next;
                            })
                          }
                          className="mt-1 h-4 w-4 accent-[var(--accent)]"
                        />

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                {row.subject || row.fileName}
                              </p>
                              <p className="truncate text-[11px] text-[var(--text-muted)]">
                                {row.fileName} · {row.sender || "Unknown sender"}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getConfidenceBadgeClass(row.confidenceLevel)}`}
                              >
                                {row.confidenceLevel} · {row.confidenceScore}%
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta.badgeClassName}`}
                              >
                                {statusMeta.label}
                              </span>
                              {row.action === "Update" &&
                              row.existingStatus !== null &&
                              row.existingStatus !== undefined ? (
                                <span className="rounded-full border border-[var(--blue-border)] bg-[var(--blue-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--blue)]">
                                  {row.allowDowngrade ? "Override: " : "Update: "}
                                  {getApplicationStatusMeta(row.existingStatus).label}{" "}
                                  → {statusMeta.label}
                                </span>
                              ) : null}
                              {row.isConflict && row.action === "Conflict" ? (
                                <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--rose)]">
                                  Conflict
                                </span>
                              ) : null}
                              {row.isDuplicate ? (
                                <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--amber)]">
                                  Duplicate
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {row.isConflict && row.conflictReason ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1.5 text-[11px] text-[var(--rose)]">
                              <span>{row.conflictReason}</span>
                              {row.matchedApplicationId ? (
                                <select
                                  aria-label={`Resolve conflict for ${row.fileName}`}
                                  value={
                                    row.action === "Update" && row.allowDowngrade
                                      ? "Override"
                                      : row.action
                                  }
                                  onChange={(event) => {
                                    const choice = event.target.value;
                                    if (choice === "Override") {
                                      updateRow(row.rowNumber, {
                                        action: "Update",
                                        allowDowngrade: true,
                                      });
                                      setSelectedRows((current) => {
                                        const next = new Set(current);
                                        next.add(row.rowNumber);
                                        return next;
                                      });
                                    } else if (choice === "Create") {
                                      updateRow(row.rowNumber, {
                                        action: "Create",
                                        allowDowngrade: false,
                                      });
                                      setSelectedRows((current) => {
                                        const next = new Set(current);
                                        next.add(row.rowNumber);
                                        return next;
                                      });
                                    } else {
                                      updateRow(row.rowNumber, {
                                        action: "Conflict",
                                        allowDowngrade: false,
                                      });
                                      setSelectedRows((current) => {
                                        const next = new Set(current);
                                        next.delete(row.rowNumber);
                                        return next;
                                      });
                                    }
                                  }}
                                  className="rounded border border-[var(--rose-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] outline-none"
                                >
                                  <option value="Conflict">Keep existing (skip)</option>
                                  <option value="Override">Override stage</option>
                                  <option value="Create">Create as new</option>
                                </select>
                              ) : null}
                            </div>
                          ) : row.matchReason ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--blue-border)] bg-[var(--blue-soft)] px-2.5 py-1.5 text-[11px] text-[var(--blue)]">
                              <span>{row.matchReason}</span>
                              {row.matchedApplicationId ? (
                                <select
                                  aria-label={`Action for ${row.fileName}`}
                                  value={row.action}
                                  onChange={(event) =>
                                    updateRow(row.rowNumber, {
                                      action: event.target.value as
                                        | "Create"
                                        | "Update"
                                        | "Skip",
                                    })
                                  }
                                  className="rounded border border-[var(--blue-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] outline-none"
                                >
                                  <option value="Update">Update existing</option>
                                  <option value="Create">Create as new</option>
                                </select>
                              ) : null}
                            </div>
                          ) : null}

                          {row.duplicateReason ? (
                            <p className="rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-1.5 text-[11px] text-[var(--amber)]">
                              {row.duplicateReason}
                            </p>
                          ) : null}

                          {row.error ? (
                            <p className="text-[11px] font-medium text-[var(--rose)]">
                              {row.error}
                            </p>
                          ) : null}

                          <div className="grid gap-2 sm:grid-cols-2">
                            <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                              Company
                              <input
                                type="text"
                                value={row.company}
                                placeholder="Company"
                                onChange={(event) =>
                                  updateRow(row.rowNumber, {
                                    company: event.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                            <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                              Role
                              <input
                                type="text"
                                value={row.title}
                                placeholder="Job title"
                                onChange={(event) =>
                                  updateRow(row.rowNumber, {
                                    title: event.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-3">
                            <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                              Stage
                              <select
                                value={row.status}
                                onChange={(event) =>
                                  updateRow(row.rowNumber, {
                                    status: Number(
                                      event.target.value,
                                    ) as ApplicationStatus,
                                  })
                                }
                                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                              >
                                {applicationStatusOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                              Platform
                              <select
                                value={row.sourcePlatform}
                                onChange={(event) =>
                                  updateRow(row.rowNumber, {
                                    sourcePlatform: event.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                              >
                                {platformChoices.map((platform) => (
                                  <option key={platform} value={platform}>
                                    {platform}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                              Applied Date
                              <input
                                type="date"
                                value={toDateOnlyInput(row.appliedAt)}
                                onChange={(event) =>
                                  updateRow(row.rowNumber, {
                                    appliedAt: event.target.value
                                      ? `${event.target.value}T00:00:00Z`
                                      : null,
                                  })
                                }
                                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                          </div>

                          <details className="text-[11px] text-[var(--text-muted)]">
                            <summary className="cursor-pointer font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                              Parser signals ({row.matchedSignals.length})
                            </summary>
                            <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                              {row.matchedSignals.length > 0 ? (
                                row.matchedSignals.map((signal, index) => (
                                  <li key={`${row.rowNumber}-${index}`}>{signal}</li>
                                ))
                              ) : (
                                <li>No strong platform or status signals matched.</li>
                              )}
                              {row.interviewDate ? (
                                <li>
                                  Interview date detected:{" "}
                                  {toDateOnlyInput(row.interviewDate)}
                                </li>
                              ) : null}
                              {row.url ? (
                                <li className="truncate">URL: {row.url}</li>
                              ) : null}
                            </ul>
                          </details>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-6 py-3.5">
          <span className="text-xs text-[var(--text-muted)]">
            {preview
              ? `${readySelectedCount} selected to import`
              : "No email files selected"}
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!preview || readySelectedCount === 0 || isImporting}
              onClick={() => void handleConfirmImport()}
            >
              {isImporting
                ? "Applying..."
                : selectedUpdateCount > 0 && selectedCreateCount === 0
                  ? `Update ${selectedUpdateCount}`
                  : selectedUpdateCount > 0
                    ? `Apply ${readySelectedCount}`
                    : `Import ${readySelectedCount || ""}`.trim()}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
