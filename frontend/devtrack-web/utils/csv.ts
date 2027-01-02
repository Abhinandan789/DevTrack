import {
  getApplicationStatusMeta,
  type Application,
} from "@/services/applicationService";
import { toDateOnlyInput } from "@/utils/date";

/** Escapes a cell according to RFC 4180 CSV rules and neutralizes formula injection. */
export function escapeCsvCell(value: string | null | undefined): string {
  const raw = value ?? "";
  // Prefix leading spreadsheet formula characters so Excel/Sheets treat them as text.
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildApplicationsCsv(applications: Application[]): string {
  const headers = [
    "Company",
    "Role",
    "Platform",
    "Location",
    "Status",
    "Applied Date",
    "Interview Date",
    "URL",
    "Notes",
  ];

  const rows = applications.map((app) => [
    escapeCsvCell(app.company),
    escapeCsvCell(app.title),
    escapeCsvCell(app.sourcePlatform ?? "Manual"),
    escapeCsvCell(app.location ?? ""),
    escapeCsvCell(getApplicationStatusMeta(app.status).label),
    escapeCsvCell(toDateOnlyInput(app.appliedAt)),
    escapeCsvCell(app.interviewDate ? toDateOnlyInput(app.interviewDate) : ""),
    escapeCsvCell(app.url ?? ""),
    escapeCsvCell(app.notes ?? ""),
  ]);

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\r\n");
}

function triggerCsvDownload(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadApplicationsCsv(applications: Application[]) {
  triggerCsvDownload(buildApplicationsCsv(applications), "devtrack-applications.csv");
}

export function downloadSampleCsvTemplate() {
  const template = [
    "Company,Role,Platform,Location,Status,Applied Date,Interview Date,URL,Notes",
    'Stripe,Backend Engineer,Naukri,Remote,Applied,2027-01-02,,https://stripe.com/jobs,"Applied via referral"',
    'Linear,Product Engineer,Wellfound,Remote,Assessment,2027-01-01,,https://linear.app/careers,"Take-home due Friday"',
  ].join("\r\n");

  triggerCsvDownload(template, "devtrack-import-template.csv");
}
