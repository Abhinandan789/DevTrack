"use client";

import { useCallback, useEffect, useState } from "react";

import { useApplications } from "@/components/applications-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CheckIcon,
  CloseIcon,
  MailIcon,
  RefreshCwIcon,
} from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast-provider";
import {
  applicationPlatformOptions,
  applicationStatusOptions,
  getApplicationStatusMeta,
  type ApplicationStatus,
} from "@/services/applicationService";
import {
  acceptInboundImport,
  getForwardingAddress,
  getInboundImports,
  ignoreInboundImport,
  type InboundForwardingAddress,
  type InboundImportItem,
} from "@/services/importService";
import { formatDateOnly, toDateOnlyInput } from "@/utils/date";

type ReviewTab = "Pending" | "Accepted" | "Ignored";

function getConfidenceBadgeClass(level: InboundImportItem["confidenceLevel"]) {
  if (level === "High") {
    return "border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]";
  }
  if (level === "Medium") {
    return "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]";
  }
  return "border border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose)]";
}

export default function ImportsPage() {
  const { showToast } = useToast();
  const { refreshApplications } = useApplications();

  const [tab, setTab] = useState<ReviewTab>("Pending");
  const [address, setAddress] = useState<InboundForwardingAddress | null>(null);
  const [items, setItems] = useState<InboundImportItem[]>([]);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        company: string;
        title: string;
        status: ApplicationStatus;
        sourcePlatform: string;
        appliedAt: string;
        action: "Create" | "Update" | "Conflict" | "Skip";
        allowDowngrade: boolean;
      }
    >
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async (selectedTab: ReviewTab) => {
    setIsLoading(true);
    try {
      const [addr, list] = await Promise.all([
        getForwardingAddress(),
        getInboundImports(selectedTab),
      ]);
      setAddress(addr);
      setItems(list);
      const nextDrafts: typeof drafts = {};
      for (const item of list) {
        nextDrafts[item.id] = {
          company: item.company,
          title: item.title,
          status: item.status,
          sourcePlatform: item.sourcePlatform,
          appliedAt: toDateOnlyInput(item.emailDate),
          action: item.action,
          allowDowngrade: false,
        };
      }
      setDrafts(nextDrafts);
    } catch (error) {
      showToast({
        title: "Unable to load imports",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData(tab);
  }, [tab, loadData]);

  async function handleCopy() {
    if (!address?.address) {
      return;
    }
    try {
      await navigator.clipboard.writeText(address.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      showToast({
        title: "Copied forwarding address",
        description: address.address,
        variant: "success",
      });
    } catch {
      showToast({
        title: "Copy failed",
        description: "Select and copy the address manually.",
        variant: "error",
      });
    }
  }

  async function handleAccept(item: InboundImportItem) {
    const draft = drafts[item.id];
    if (!draft || !draft.company.trim() || !draft.title.trim()) {
      showToast({
        title: "Company and role required",
        description: "Fill in both fields before accepting.",
        variant: "error",
      });
      return;
    }
    if (draft.action === "Conflict") {
      showToast({
        title: "Resolve conflict first",
        description: "Choose Override stage, Create as new, or Ignore.",
        variant: "info",
      });
      return;
    }

    setBusyIds((curr) => [...curr, item.id]);
    try {
      const result = await acceptInboundImport(item.id, {
        company: draft.company.trim(),
        title: draft.title.trim(),
        location: item.location,
        sourcePlatform: draft.sourcePlatform,
        url: item.url,
        status: draft.status,
        appliedAt: draft.appliedAt ? `${draft.appliedAt}T12:00:00Z` : item.emailDate,
        interviewDate: item.interviewDate,
        notes: item.notes,
        action: draft.action === "Skip" ? "Skip" : draft.action,
        matchedApplicationId: item.matchedApplicationId,
        allowDowngrade: draft.allowDowngrade,
      });

      setItems((curr) => curr.filter((entry) => entry.id !== item.id));
      await refreshApplications();
      showToast({
        title: result.updatedCount > 0 ? "Application updated" : "Application added",
        description:
          result.updatedCount > 0
            ? `${draft.company} moved to ${getApplicationStatusMeta(draft.status).label}.`
            : `${draft.company} · ${draft.title} is now tracked.`,
        variant: "success",
      });
    } catch (error) {
      showToast({
        title: "Accept failed",
        description:
          error instanceof Error ? error.message : "Unable to accept import.",
        variant: "error",
      });
    } finally {
      setBusyIds((curr) => curr.filter((id) => id !== item.id));
    }
  }

  async function handleIgnore(item: InboundImportItem) {
    setBusyIds((curr) => [...curr, item.id]);
    try {
      await ignoreInboundImport(item.id);
      setItems((curr) => curr.filter((entry) => entry.id !== item.id));
      showToast({
        title: "Email ignored",
        description: `${item.company || item.subject} moved to Ignored.`,
        variant: "info",
      });
    } catch (error) {
      showToast({
        title: "Ignore failed",
        description:
          error instanceof Error ? error.message : "Unable to ignore import.",
        variant: "error",
      });
    } finally {
      setBusyIds((curr) => curr.filter((id) => id !== item.id));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-[var(--text-primary)]">
            Inbound imports<span className="text-[var(--accent)]">.</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Forward job confirmations, assessments, interviews, or rejections to review them here before saving.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadData(tab)}
          disabled={isLoading}
        >
          <RefreshCwIcon className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Forwarding address spotlight */}
      <Card className="border-[var(--accent-border)] bg-[var(--accent-soft)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
                Your forwarding address
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  address?.isConfigured
                    ? "border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]"
                    : "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]"
                }`}
              >
                {address?.isConfigured ? "Webhook live" : "Awaiting Resend keys"}
              </span>
            </div>
            <p className="mt-1.5 break-all font-mono text-sm font-bold text-[var(--text-primary)]">
              {address?.address ||
                (address?.token
                  ? `${address.token}@<your-resend-domain>`
                  : "Loading address...")}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Forward any Naukri, AmbitionBox, Wellfound, LinkedIn, Greenhouse, Lever, Workday, or Ashby email here.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={!address?.address}
            onClick={() => void handleCopy()}
          >
            {copied ? (
              <>
                <CheckIcon className="h-3.5 w-3.5" />
                Copied
              </>
            ) : (
              <>
                <MailIcon className="h-3.5 w-3.5" />
                Copy address
              </>
            )}
          </Button>
        </div>
      </Card>

      {/* Queue tabs */}
      <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-1">
        {(["Pending", "Accepted", "Ignored"] as const).map((entry) => (
          <button
            key={entry}
            type="button"
            onClick={() => setTab(entry)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              tab === entry
                ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {entry}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Card className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl bg-[var(--bg-surface-2)]"
            />
          ))}
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<MailIcon className="h-5 w-5" />}
          title={
            tab === "Pending"
              ? "Inbox queue is empty"
              : `No ${tab.toLowerCase()} emails`
          }
          description={
            tab === "Pending"
              ? "Forward a job email to your DevTrack address above, or use Import .eml on Applications."
              : `Emails you mark as ${tab.toLowerCase()} appear here.`
          }
          ctaHref="/applications"
          ctaLabel="Open applications"
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const draft = drafts[item.id];
            const isBusy = busyIds.includes(item.id);
            const statusMeta = getApplicationStatusMeta(
              draft?.status ?? item.status,
            );
            const platformChoices = applicationPlatformOptions.includes(
              (draft?.sourcePlatform ?? item.sourcePlatform) as (typeof applicationPlatformOptions)[number],
            )
              ? applicationPlatformOptions
              : ([
                  draft?.sourcePlatform ?? item.sourcePlatform,
                  ...applicationPlatformOptions,
                ] as const);

            return (
              <Card key={item.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                      {item.subject || `${item.company} · ${item.title}`}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                      {item.sender || "Unknown sender"} ·{" "}
                      {formatDateOnly(item.emailDate)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getConfidenceBadgeClass(item.confidenceLevel)}`}
                    >
                      {item.confidenceLevel} · {item.confidenceScore}%
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta.badgeClassName}`}
                    >
                      {statusMeta.label}
                    </span>
                    {tab === "Pending" &&
                    draft?.action === "Update" &&
                    item.existingStatus !== null &&
                    item.existingStatus !== undefined ? (
                      <span className="rounded-full border border-[var(--blue-border)] bg-[var(--blue-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--blue)]">
                        {draft.allowDowngrade ? "Override: " : "Update: "}
                        {getApplicationStatusMeta(item.existingStatus).label} →{" "}
                        {statusMeta.label}
                      </span>
                    ) : null}
                    {tab === "Pending" && item.isConflict && draft?.action === "Conflict" ? (
                      <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--rose)]">
                        Conflict
                      </span>
                    ) : null}
                    {tab === "Pending" && item.isDuplicate ? (
                      <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--amber)]">
                        Duplicate
                      </span>
                    ) : null}
                  </div>
                </div>

                {tab === "Pending" && draft ? (
                  <>
                    {item.isConflict && item.conflictReason ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-2 text-xs text-[var(--rose)]">
                        <span>{item.conflictReason}</span>
                        <select
                          aria-label="Resolve conflict"
                          value={
                            draft.action === "Update" && draft.allowDowngrade
                              ? "Override"
                              : draft.action
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            setDrafts((curr) => ({
                              ...curr,
                              [item.id]: {
                                ...curr[item.id],
                                action: val === "Override" ? "Update" : (val as "Conflict" | "Create"),
                                allowDowngrade: val === "Override",
                              },
                            }));
                          }}
                          className="rounded border border-[var(--rose-border)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] outline-none"
                        >
                          <option value="Conflict">Keep existing</option>
                          <option value="Override">Override stage</option>
                          <option value="Create">Create as new</option>
                        </select>
                      </div>
                    ) : item.matchReason ? (
                      <div className="rounded-lg border border-[var(--blue-border)] bg-[var(--blue-soft)] px-3 py-2 text-xs text-[var(--blue)]">
                        {item.matchReason}
                      </div>
                    ) : item.duplicateReason ? (
                      <div className="rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)] px-3 py-2 text-xs text-[var(--amber)]">
                        {item.duplicateReason}
                      </div>
                    ) : null}

                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Company
                        <input
                          type="text"
                          value={draft.company}
                          onChange={(e) =>
                            setDrafts((curr) => ({
                              ...curr,
                              [item.id]: { ...curr[item.id], company: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Role
                        <input
                          type="text"
                          value={draft.title}
                          onChange={(e) =>
                            setDrafts((curr) => ({
                              ...curr,
                              [item.id]: { ...curr[item.id], title: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                        />
                      </label>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Stage
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setDrafts((curr) => ({
                              ...curr,
                              [item.id]: {
                                ...curr[item.id],
                                status: Number(e.target.value) as ApplicationStatus,
                              },
                            }))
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
                          value={draft.sourcePlatform}
                          onChange={(e) =>
                            setDrafts((curr) => ({
                              ...curr,
                              [item.id]: {
                                ...curr[item.id],
                                sourcePlatform: e.target.value,
                              },
                            }))
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                        >
                          {platformChoices.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Date
                        <input
                          type="date"
                          value={draft.appliedAt}
                          onChange={(e) =>
                            setDrafts((curr) => ({
                              ...curr,
                              [item.id]: { ...curr[item.id], appliedAt: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <details className="text-[11px] text-[var(--text-muted)]">
                        <summary className="cursor-pointer font-semibold text-[var(--text-secondary)]">
                          Parser signals ({item.matchedSignals.length})
                        </summary>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4">
                          {item.matchedSignals.map((sig, idx) => (
                            <li key={idx}>{sig}</li>
                          ))}
                        </ul>
                      </details>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleIgnore(item)}
                        >
                          <CloseIcon className="h-3.5 w-3.5" />
                          Ignore
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isBusy || draft.action === "Conflict"}
                          onClick={() => void handleAccept(item)}
                        >
                          <CheckIcon className="h-3.5 w-3.5" />
                          {draft.action === "Update" ? "Apply update" : "Accept"}
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {item.company} · {item.title} · {item.sourcePlatform}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
