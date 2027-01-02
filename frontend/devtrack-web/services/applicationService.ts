import { apiClient, type ApiResponse } from "@/utils/apiClient";

export type ApplicationStatus = 0 | 1 | 2 | 3 | 4;

export type Application = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  location?: string;
  url?: string;
  sourcePlatform?: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt?: string;
  interviewDate?: string | null;
  notes?: string | null;
};

export type ApplicationHistoryEntry = {
  id: string;
  applicationId: string;
  fromStatus?: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changeSource: string;
  note?: string | null;
  changedAt: string;
};

export type CsvApplicationRow = {
  rowNumber: number;
  company: string;
  title: string;
  location: string;
  sourcePlatform: string;
  url: string;
  status: ApplicationStatus;
  appliedAt?: string | null;
  interviewDate?: string | null;
  notes?: string | null;
  isDuplicate: boolean;
  error?: string | null;
};

export type CsvImportPreviewResponse = {
  rows: CsvApplicationRow[];
  totalRows: number;
  validNewRows: number;
  duplicateRows: number;
  invalidRows: number;
};

export type CsvImportResultResponse = {
  importedCount: number;
  skippedDuplicateCount: number;
  failedCount: number;
  errors: string[];
  importedApplications: Application[];
};

export type EmailApplicationRow = {
  rowNumber: number;
  fileName: string;
  sender: string;
  subject: string;
  company: string;
  title: string;
  location: string;
  sourcePlatform: string;
  url: string;
  status: ApplicationStatus;
  appliedAt?: string | null;
  interviewDate?: string | null;
  notes?: string | null;
  confidenceScore: number;
  confidenceLevel: "High" | "Medium" | "Low";
  matchedSignals: string[];
  isDuplicate: boolean;
  duplicateApplicationId?: string | null;
  duplicateReason?: string | null;
  action: "Create" | "Update" | "Conflict" | "Skip";
  matchedApplicationId?: string | null;
  existingStatus?: ApplicationStatus | null;
  matchReason?: string | null;
  isConflict: boolean;
  conflictReason?: string | null;
  allowDowngrade: boolean;
  error?: string | null;
};

export type EmailImportPreviewResponse = {
  rows: EmailApplicationRow[];
  totalFiles: number;
  validNewRows: number;
  updateRows: number;
  conflictRows: number;
  duplicateRows: number;
  lowConfidenceRows: number;
  invalidRows: number;
};

export type EmailImportResultResponse = {
  importedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  failedCount: number;
  errors: string[];
  importedApplications: Application[];
  updatedApplications: Application[];
};

export const applicationPlatformOptions = [
  "Manual",
  "Naukri",
  "Wellfound",
  "LinkedIn",
  "Greenhouse",
  "Lever",
  "Workday",
  "Ashby",
  "Remote OK",
  "Remotive",
  "Arbeitnow",
  "Adzuna",
  "CSV",
  "Email",
  "Other",
] as const;

type JobApplicationPayload = {
  jobId?: string;
  title: string;
  company: string;
  location?: string;
  url?: string;
  source?: string;
  status?: ApplicationStatus;
  appliedAt?: string | null;
  interviewDate?: string | null;
  notes?: string;
};

export const applicationStatusOptions: Array<{
  value: ApplicationStatus;
  label: string;
  badgeClassName: string;
  barColor: string;
  dotColor: string;
}> = [
  {
    value: 0,
    label: "Applied",
    badgeClassName:
      "border border-[var(--blue-border)] bg-[var(--blue-soft)] text-[var(--blue)]",
    barColor: "bg-[var(--blue)]",
    dotColor: "bg-[var(--blue)]",
  },
  {
    value: 4,
    label: "Assessment",
    badgeClassName:
      "border border-[var(--violet-border)] bg-[var(--violet-soft)] text-[var(--violet)]",
    barColor: "bg-[var(--violet-solid)]",
    dotColor: "bg-[var(--violet-solid)]",
  },
  {
    value: 1,
    label: "Interview",
    badgeClassName:
      "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]",
    barColor: "bg-[var(--amber-solid)]",
    dotColor: "bg-[var(--amber-solid)]",
  },
  {
    value: 3,
    label: "Offer",
    badgeClassName:
      "border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]",
    barColor: "bg-[var(--emerald-solid)]",
    dotColor: "bg-[var(--emerald-solid)]",
  },
  {
    value: 2,
    label: "Rejected",
    badgeClassName:
      "border border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose)]",
    barColor: "bg-[var(--rose-solid)]",
    dotColor: "bg-[var(--rose-solid)]",
  },
];

export function getApplicationStatusMeta(status: ApplicationStatus) {
  return (
    applicationStatusOptions.find((option) => option.value === status) ??
    applicationStatusOptions[0]
  );
}

export async function getApplications() {
  const response = await apiClient.get<ApiResponse<Application[]>>("/applications");

  if (!response.success) {
    throw new Error(response.message || "Unable to load applications.");
  }

  return response.data ?? [];
}

export async function createApplication(payload: JobApplicationPayload) {
  const response = await apiClient.post<ApiResponse<Application>>("/applications/apply", {
    jobId: payload.jobId ?? "00000000-0000-0000-0000-000000000000",
    title: payload.title,
    company: payload.company,
    location: payload.location ?? "Not specified",
    url: payload.url ?? "",
    source: payload.source ?? "Manual",
    status: payload.status,
    appliedAt: payload.appliedAt || undefined,
    interviewDate: payload.interviewDate || undefined,
    notes: payload.notes,
  });

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to create application.");
  }

  return response.data;
}

export async function updateStatus(
  id: string,
  status: ApplicationStatus,
  interviewDate?: string | null,
  notes?: string | null,
) {
  const response = await apiClient.put<ApiResponse<Application>>(`/applications/${id}`, {
    status,
    interviewDate,
    notes,
  });

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to update application.");
  }

  return response.data;
}

export async function deleteApplication(id: string) {
  const response = await apiClient.delete<ApiResponse<null>>(`/applications/${id}`);

  if (!response.success) {
    throw new Error(response.message || "Unable to delete application.");
  }
}

export async function getApplicationHistory(id: string) {
  const response = await apiClient.get<ApiResponse<ApplicationHistoryEntry[]>>(
    `/applications/${id}/history`,
  );

  if (!response.success) {
    throw new Error(response.message || "Unable to load application history.");
  }

  return response.data ?? [];
}

export async function previewCsvImport(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<ApiResponse<CsvImportPreviewResponse>>(
    "/applications/import/csv/preview",
    formData,
  );

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to parse CSV file.");
  }

  return response.data;
}

export async function importCsvApplications(rows: CsvApplicationRow[]) {
  const response = await apiClient.post<ApiResponse<CsvImportResultResponse>>(
    "/applications/import/csv",
    { rows },
  );

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to import applications.");
  }

  return response.data;
}

export async function previewEmailImport(files: File[]) {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const response = await apiClient.post<ApiResponse<EmailImportPreviewResponse>>(
    "/applications/import/eml/preview",
    formData,
  );

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to parse .eml file(s).");
  }

  return response.data;
}

export async function importEmailApplications(rows: EmailApplicationRow[]) {
  const response = await apiClient.post<ApiResponse<EmailImportResultResponse>>(
    "/applications/import/eml",
    { rows },
  );

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to import parsed emails.");
  }

  return response.data;
}
