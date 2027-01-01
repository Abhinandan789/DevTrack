import { apiClient, type ApiResponse } from "@/utils/apiClient";

type AuthResponse = {
  token: string;
};

type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

export async function login(email: string, password: string) {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    "/auth/login",
    {
      email,
      password,
    },
    { skipAuthRedirect: true },
  );

  if (!response.success || !response.data) {
    throw new Error(response.message || "Invalid credentials.");
  }

  return response.data;
}

export async function register(payload: RegisterPayload) {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    "/auth/register",
    payload,
  );

  if (!response.success) {
    throw new Error(response.message || "Unable to create your account.");
  }

  return response;
}

export async function getCurrentUser() {
  const response = await apiClient.get<ApiResponse<CurrentUser>>("/auth/me");

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to load profile.");
  }

  return response.data;
}

export async function logoutRequest() {
  await apiClient.post<ApiResponse<null>>("/auth/logout");
}
