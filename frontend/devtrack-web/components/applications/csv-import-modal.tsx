"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CloseIcon, DownloadIcon, UploadIcon } from "@/components/ui/icons";
import {
  getApplicationStatusMeta,
  importCsvApplications,
  previewCsvImport,
  type CsvApplicationRow,
  type CsvImportPreviewResponse,
  type CsvImportResultResponse,
} from "@/services/applicationService";
import { downloadSampleCsvTemplate } from "@/utils/csv";

type CsvImportModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onImported: (result: CsvImportResultResponse) => void;
  onError: (message: string) => void;
};

export function CsvImportModal({
  isOpen,
  onClose,
  onImported,
  onError,
}: CsvImportModalProps) {
  const [preview, setPreview] = useState<CsvImportPreviewResponse | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [fileName, setFileName] = useState("");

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
    setSelectedRows(new Set());
    setFileName("");
  }

  async function handleFileChange(file: File) {
    setIsParsing(true);
    setFileName(file.name);
    try {
      const nextPreview = await previewCsvImport(file);
      setPreview(nextPreview);
      // Pre-select only valid non-duplicate rows.
      const defaultSelected = new Set(
        nextPreview.rows
          .filter((row) => !row.error && !row.isDuplicate)
          .map((row) => row.rowNumber),
      );
      setSelectedRows(defaultSelected);
    } catch (error) {
      reset();
      onError(error instanceof Error ? error.message : "Unable to read CSV file.");
    } finally {
      setIsParsing(false);
    }
  }

  async function handleConfirmImport() {
    if (!preview) {
      return;
    }

    const rowsToImport: CsvApplicationRow[] = preview.rows.filter(
      (row) => selectedRows.has(row.rowNumber) && !row.error,
    );
    if (rowsToImport.length === 0) {
      return;
    }

    setIsImporting(true);
    try {
      const result = await importCsvApplications(rowsToImport);
      onImported(result);
      reset();
      onClose();
    } catch (error) {
      onError(error instanceof Error ? error.message : "CSV import failed.");
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close CSV import modal"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--backdrop-overlay)] backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-import-title"
        className="relative z-[221] flex max-h-[90vh] w-full max-w-2xl animate-[fade-up_160ms_ease] flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
              Bulk import
            </p>
            <h2
              id="csv-import-title"
              className="font-display mt-0.5 text-xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]"
            >
              Import from CSV<span className="text-[var(--accent)]">.</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Review parsed rows and duplicates before anything is saved.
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
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)] p-6 text-center">
            <label
              htmlFor="csv-file-input"
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--cta-bg)] px-4 py-2 text-xs font-semibold text-[var(--cta-fg)] transition hover:bg-[var(--cta-hover)] ${
                isParsing ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <UploadIcon className="h-3.5 w-3.5" />
              {isParsing
                ? "Parsing CSV..."
                : fileName
                  ? `Replace ${fileName}`
                  : "Choose .csv file"}
            </label>
            <input
              id="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={isParsing}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void handleFileChange(file);
                }
                event.target.value = "";
              }}
            />
            <p className="max-w-md text-xs text-[var(--text-muted)]">
              Accepted headers: Company, Role/Title, Platform/Source, Location,
              Status/Stage, Applied Date, Interview Date, URL, Notes. Max 2 MB.
            </p>
            <button
              type="button"
              onClick={downloadSampleCsvTemplate}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              Download sample template
            </button>
          </div>

          {preview ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full border border-[var(--emerald-border)] bg-[var(--emerald-soft)] px-2.5 py-1 text-[var(--emerald)]">
                  {preview.validNewRows} new
                </span>
                <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-1 text-[var(--amber)]">
                  {preview.duplicateRows} duplicate{preview.duplicateRows === 1 ? "" : "s"}
                </span>
                {preview.invalidRows > 0 ? (
                  <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1 text-[var(--rose)]">
                    {preview.invalidRows} invalid
                  </span>
                ) : null}
              </div>

              <div className="max-h-72 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <div className="divide-y divide-[var(--border-subtle)]">
                  {preview.rows.map((row) => {
                    const meta = getApplicationStatusMeta(row.status);
                    const isChecked = selectedRows.has(row.rowNumber);
                    const disabled = Boolean(row.error);

                    return (
                      <label
                        key={row.rowNumber}
                        className={`flex items-start gap-3 p-3 text-xs ${
                          disabled ? "opacity-60" : "cursor-pointer hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={disabled}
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
                          className="mt-0.5 h-3.5 w-3.5 accent-[var(--accent)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {row.company || "—"} · {row.title || "—"}
                            </p>
                            <div className="flex items-center gap-1.5">
                              {row.error ? (
                                <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--rose)]">
                                  Invalid
                                </span>
                              ) : row.isDuplicate ? (
                                <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--amber)]">
                                  Duplicate
                                </span>
                              ) : (
                                <span className="rounded-full border border-[var(--emerald-border)] bg-[var(--emerald-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--emerald)]">
                                  New
                                </span>
                              )}
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.badgeClassName}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                            {row.error
                              ? `Row ${row.rowNumber}: ${row.error}`
                              : `Row ${row.rowNumber} · ${row.sourcePlatform} · ${row.location}`}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-6 py-3.5">
          <span className="text-xs text-[var(--text-muted)]">
            {preview ? `${selectedRows.size} selected` : "No file selected"}
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!preview || selectedRows.size === 0 || isImporting}
              onClick={() => void handleConfirmImport()}
            >
              {isImporting
                ? "Importing..."
                : `Import ${selectedRows.size || ""}`.trim()}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
