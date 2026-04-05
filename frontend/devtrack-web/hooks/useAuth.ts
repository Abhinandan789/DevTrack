"use client";

import { useRouter } from "next/navigation";

import { getUserFromToken } from "@/utils/auth";

export function useAuth() {
  const router = useRouter();

  function getToken() {
    if (typeof window === "undefined") {
      return null;
    }

    return window.localStorage.getItem("token");
  }

  function isAuthenticated() {
    return Boolean(getToken());
  }

  function getUser() {
    return getUserFromToken(getToken());
  }

  function logout() {
    if (typeof window !== "undefined") {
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
