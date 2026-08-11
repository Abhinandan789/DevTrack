import { apiClient } from "@/utils/apiClient";

/**
 * Dispatched on window after any application mutation succeeds, so stale
 * consumers (e.g. the sidebar's "Today" card) can refetch.
 */
export const APPLICATIONS_CHANGED_EVENT = "devtrack:applications-changed";

function notifyApplicationsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(APPLICATIONS_CHANGED_EVENT));
  }
}

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

export type ApplicationStatus = 0 | 1 | 2 | 3;

export type Application = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  appliedAt: string;
  interviewDate?: string | null;
  notes?: string | null;
};

type JobApplicationPayload = {
  jobId: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source?: string;
  notes?: string;
};

export const applicationStatusOptions: Array<{
  value: ApplicationStatus;
  label: string;
  badgeClassName: string;
  barClassName: string;
}> = [
  {
    value: 0,
    label: "Applied",
    badgeClassName: "bg-slate-100 text-slate-600",
    barClassName: "bg-blue-500",
  },
  {
    value: 1,
    label: "Interview",
    badgeClassName: "bg-blue-50 text-blue-700",
    barClassName: "bg-amber-500",
  },
  {
    value: 2,
    label: "Rejected",
    badgeClassName: "bg-rose-50 text-rose-700",
    barClassName: "bg-rose-500",
  },
  {
    value: 3,
    label: "Offer",
    badgeClassName: "bg-emerald-50 text-emerald-700",
    barClassName: "bg-emerald-500",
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
  const response = await apiClient.post<ApiResponse<Application>>("/applications/apply", payload);

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to create application.");
  }

  notifyApplicationsChanged();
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

  notifyApplicationsChanged();
  return response.data;
}

export async function deleteApplication(id: string) {
  const response = await apiClient.delete<ApiResponse<null>>(`/applications/${id}`);

  if (!response.success) {
    throw new Error(response.message || "Unable to delete application.");
  }

  notifyApplicationsChanged();
}
