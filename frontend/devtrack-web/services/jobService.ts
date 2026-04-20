import { apiClient } from "@/utils/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source?: string;
};

export type SavedJob = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  url: string;
  savedAt: string;
};

export async function getJobs(keyword: string, page = "1") {
  const params = new URLSearchParams({ page });
  if (keyword.trim()) {
    params.set("keyword", keyword.trim());
  }
  const response = await apiClient.get<ApiResponse<Job[]>>(`/jobs?${params.toString()}`);

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to load jobs right now.");
  }

  return response.data;
}

export async function getSavedJobs() {
  const response = await apiClient.get<ApiResponse<SavedJob[]>>("/jobs/saved");

  if (!response.success) {
    throw new Error(response.message || "Unable to load saved jobs.");
  }

  if (!response.data) {
    return [];
  }

  return response.data;
}

export async function saveJob(job: Job) {
  const response = await apiClient.post<ApiResponse<SavedJob>>("/jobs/save", {
    jobId: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    url: job.url,
    source: job.source,
  });

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to save this job.");
  }

  return response.data;
}

export async function removeSavedJob(jobId: string) {
  const response = await apiClient.delete<ApiResponse<null>>(`/jobs/saved/${jobId}`);

  if (!response.success) {
    throw new Error(response.message || "Unable to remove this saved job.");
  }
}
