import { apiClient } from "@/utils/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

export type ResumeInfo = {
  resumeFileName: string;
  resumeContentType: string;
  updatedAt: string;
};

export type ResumeParseResult = {
  name: string;
  email: string;
  phone: string;
  yearsOfExperience: number | null;
  skills: string[];
};

export async function parseResume() {
  const response = await apiClient.post<ApiResponse<ResumeParseResult>>(
    "/profile/resume/parse",
  );

  if (!response.success || !response.data) {
    return null;
  }

  return response.data;
}

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx", ".txt"];

export function validateResumeFile(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!extension || !ALLOWED_EXTENSIONS.includes(`.${extension}`)) {
    return "Resume must be a PDF, DOC, DOCX or TXT file.";
  }

  if (file.size > MAX_RESUME_BYTES) {
    return "Resume must be 5 MB or smaller.";
  }

  return null;
}

function getBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }

  return baseUrl;
}

function getToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem("token");
}

export async function getResumeInfo() {
  try {
    const response = await apiClient.get<ApiResponse<ResumeInfo>>(
      "/profile/resume/info",
    );

    if (!response.success) {
      return null;
    }

    return response.data;
  } catch {
    // A missing resume is the normal state (backend responds 404 with
    // "No resume on file"), and this info is optional — it must never block
    // the applications list or any other page from loading.
    return null;
  }
}

export async function uploadResume(file: File) {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);

  const response = await fetch(`${getBaseUrl()}/profile/resume`, {
    method: "PUT",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw) as unknown;
    } catch {
      data = raw;
    }
  }

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data
        ? String(data.message)
        : `Upload failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as ApiResponse<ResumeInfo>;
}

export async function deleteResume() {
  const response = await apiClient.delete<ApiResponse<null>>("/profile/resume");

  if (!response.success) {
    throw new Error(response.message || "Unable to remove resume.");
  }
}

/**
 * Downloads the stored resume as a blob (auth via header, not query param)
 * and triggers a browser save dialog.
 */
export async function downloadResume(fileName?: string) {
  const token = getToken();
  const response = await fetch(`${getBaseUrl()}/profile/resume`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}`);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "resume";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
