import { apiClient } from "@/utils/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

type AuthResponse = {
  token: string;
};

type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};

export async function login(email: string, password: string) {
  const response = await apiClient.post<ApiResponse<AuthResponse>>("/auth/login", {
    email,
    password,
  });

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
