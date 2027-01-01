"use client";

import { useRouter } from "next/navigation";

import { clearProfile } from "@/services/profileService";
import { getUserFromToken, isTokenExpired } from "@/utils/auth";

export function useAuth() {
  const router = useRouter();

  function getToken() {
    if (typeof window === "undefined") {
      return null;
    }

    return window.localStorage.getItem("token");
  }

  function isAuthenticated() {
    const token = getToken();
    return Boolean(token && !isTokenExpired(token));
  }

  function getUser() {
    return getUserFromToken(getToken());
  }

  function logout() {
    if (typeof window !== "undefined") {
      clearProfile();
      window.localStorage.removeItem("token");
    }

    router.push("/login");
  }

  return {
    getToken,
    getUser,
    isAuthenticated,
    logout,
  };
}
