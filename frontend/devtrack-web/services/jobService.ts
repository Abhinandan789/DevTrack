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
  salary?: string;
  tags?: string[];
  postedAt?: string | null;
  description?: string;
  category?: string;
};

export type JobSearchResult = {
  items: Job[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type SavedJob = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source?: string;
  salary?: string;
  tags?: string[];
  postedAt?: string | null;
  savedAt: string;
};

export async function getJobs(
  keyword: string,
  page = 1,
  pageSize = 6,
  techOnly = false,
) {
  const params = new URLSearchParams({ page: String(page) });
  if (pageSize > 0) {
    params.set("pageSize", String(pageSize));
  }
  if (keyword.trim()) {
    params.set("keyword", keyword.trim());
  }
  if (techOnly) {
    params.set("techOnly", "true");
  }
  const response = await apiClient.get<ApiResponse<JobSearchResult>>(
    `/jobs?${params.toString()}`,
  );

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
    salary: job.salary,
    tags: job.tags,
    postedAt: job.postedAt,
    description: job.description,
    category: job.category,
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
