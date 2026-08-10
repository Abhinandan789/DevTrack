import { apiClient } from "@/utils/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

export async function sendTestEmail() {
  const response = await apiClient.post<ApiResponse<null>>("/notifications/test");

  if (!response.success) {
    throw new Error(response.message || "Unable to send test email.");
  }
}
