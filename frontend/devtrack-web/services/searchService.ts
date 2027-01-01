import { apiClient, type ApiResponse } from "@/utils/apiClient";

export type SavedSearch = {
  id: string;
  name: string;
  keyword: string;
  techOnly: boolean;
  createdAt: string;
};

/**
 * Builds the `/jobs` route URL for a saved search, preserving both keyword
 * and `techOnly=false` so shortcut launches match the saved filter exactly.
 */
export function buildSavedSearchHref(
  search: Pick<SavedSearch, "keyword" | "techOnly">,
) {
  const params = new URLSearchParams();
  const trimmedKeyword = search.keyword.trim();

  if (trimmedKeyword) {
    params.set("keyword", trimmedKeyword);
  }
  if (!search.techOnly) {
    params.set("techOnly", "false");
  }

  const query = params.toString();
  return query ? `/jobs?${query}` : "/jobs";
}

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
