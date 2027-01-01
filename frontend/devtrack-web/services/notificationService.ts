import { apiClient, type ApiResponse } from "@/utils/apiClient";

export async function sendTestEmail() {
  const response = await apiClient.post<ApiResponse<null>>("/notifications/test");

  if (!response.success) {
    throw new Error(response.message || "Unable to send test email.");
  }
}
