import { apiClient, type ApiResponse } from "@/utils/apiClient";

export type ApplicationStatus = 0 | 1 | 2 | 3;

export type Application = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt?: string;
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
    value: 1,
    label: "Interview",
    badgeClassName:
      "border border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]",
    barColor: "bg-[var(--amber-solid)]",
    dotColor: "bg-[var(--amber-solid)]",
  },
  {
    value: 2,
    label: "Rejected",
    badgeClassName:
      "border border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose)]",
    barColor: "bg-[var(--rose-solid)]",
    dotColor: "bg-[var(--rose-solid)]",
  },
  {
    value: 3,
    label: "Offer",
    badgeClassName:
      "border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]",
    barColor: "bg-[var(--emerald-solid)]",
    dotColor: "bg-[var(--emerald-solid)]",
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
