import { apiClient, ApiError, type ApiResponse } from "@/utils/apiClient";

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

export async function getResumeInfo() {
  try {
    const response = await apiClient.get<ApiResponse<ResumeInfo>>("/profile/resume/info");

    if (!response.success) {
      return null;
    }

    return response.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }

    throw error;
  }
}

export async function uploadResume(file: File) {
  const form = new FormData();
  form.append("file", file);

  return apiClient.put<ApiResponse<ResumeInfo>>("/profile/resume", form);
}

export async function deleteResume() {
  const response = await apiClient.delete<ApiResponse<null>>("/profile/resume");

  if (!response.success) {
    throw new Error(response.message || "Unable to remove resume.");
  }
}

/**
 * Downloads the stored resume as a blob via apiClient (so credentials and
 * 401 session handling are applied consistently) and triggers a save dialog.
 */
export async function downloadResume(fileName?: string) {
  const blob = await apiClient.getBlob("/profile/resume");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "resume";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
