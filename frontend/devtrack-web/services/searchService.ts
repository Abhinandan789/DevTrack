import { apiClient } from "@/utils/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

export type SavedSearch = {
  id: string;
  name: string;
  keyword: string;
  techOnly: boolean;
  createdAt: string;
};

export async function getSavedSearches() {
  const response = await apiClient.get<ApiResponse<SavedSearch[]>>("/searches");

  if (!response.success) {
    throw new Error(response.message || "Unable to load saved searches.");
  }

  return response.data ?? [];
}

export async function createSavedSearch(payload: {
  name: string;
  keyword: string;
  techOnly: boolean;
}) {
  const response = await apiClient.post<ApiResponse<SavedSearch>>("/searches", payload);

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to save this search.");
  }

  return response.data;
}

export async function deleteSavedSearch(searchId: string) {
  const response = await apiClient.delete<ApiResponse<null>>(`/searches/${searchId}`);

  if (!response.success) {
    throw new Error(response.message || "Unable to delete this saved search.");
  }
}
