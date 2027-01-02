import { apiClient, type ApiResponse } from "@/utils/apiClient";
import type {
  ApplicationStatus,
  EmailImportResultResponse,
} from "@/services/applicationService";

export type InboundForwardingAddress = {
  token: string;
  domain: string;
  address: string;
  isConfigured: boolean;
};

export type InboundImportItem = {
  id: string;
  sender: string;
  subject: string;
  company: string;
  title: string;
  location: string;
  sourcePlatform: string;
  url: string;
  status: ApplicationStatus;
  emailDate: string;
  interviewDate?: string | null;
  notes?: string | null;
  confidenceScore: number;
  confidenceLevel: "High" | "Medium" | "Low";
  matchedSignals: string[];
  reviewState: "Pending" | "Accepted" | "Ignored";
  resultApplicationId?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  action: "Create" | "Update" | "Conflict" | "Skip";
  matchedApplicationId?: string | null;
  existingStatus?: ApplicationStatus | null;
  matchReason?: string | null;
  isDuplicate: boolean;
  duplicateReason?: string | null;
  isConflict: boolean;
  conflictReason?: string | null;
};

export type AcceptInboundImportPayload = {
  company: string;
  title: string;
  location: string;
  sourcePlatform: string;
  url: string;
  status: ApplicationStatus;
  appliedAt?: string | null;
  interviewDate?: string | null;
  notes?: string | null;
  action: "Create" | "Update" | "Skip";
  matchedApplicationId?: string | null;
  allowDowngrade: boolean;
};

export async function getForwardingAddress() {
  const response = await apiClient.get<ApiResponse<InboundForwardingAddress>>(
    "/imports/address",
  );
  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to load forwarding address.");
  }
  return response.data;
}

export async function getInboundImports(state: "Pending" | "Accepted" | "Ignored" = "Pending") {
  const response = await apiClient.get<ApiResponse<InboundImportItem[]>>(
    `/imports?state=${encodeURIComponent(state)}`,
  );
  if (!response.success) {
    throw new Error(response.message || "Unable to load inbound imports.");
  }
  return response.data ?? [];
}

export async function acceptInboundImport(
  id: string,
  payload: AcceptInboundImportPayload,
) {
  const response = await apiClient.post<ApiResponse<EmailImportResultResponse>>(
    `/imports/${id}/accept`,
    payload,
  );
  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to accept import.");
  }
  return response.data;
}

export async function ignoreInboundImport(id: string) {
  const response = await apiClient.post<ApiResponse<InboundImportItem>>(
    `/imports/${id}/ignore`,
    {},
  );
  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to ignore import.");
  }
  return response.data;
}
