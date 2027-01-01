"use client";

import { useRouter } from "next/navigation";

import { useAuthContext } from "@/components/protected-layout";
import { logoutRequest } from "@/services/authService";
import { clearProfile } from "@/services/profileService";

export function useAuth() {
  const router = useRouter();
  const context = useAuthContext();

  function isAuthenticated() {
    return Boolean(context?.isAuthenticated);
  }

  function getUser() {
    return context?.authUser ?? null;
  }

  async function logout() {
    if (context) {
      await context.logout();
      return;
    }

    clearProfile();
    try {
      await logoutRequest();
    } catch {
      // Redirect to login even if cookie clear request fails.
    }
    router.push("/login");
  }

  return {
    user: context?.user ?? null,
    isLoading: context?.isLoading ?? false,
    getUser,
    isAuthenticated,
    logout,
  };
}
