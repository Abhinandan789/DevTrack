"use client";

import { useRouter } from "next/navigation";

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

  function logout() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("token");
    }

    router.push("/login");
  }

  return {
    getToken,
    isAuthenticated,
    logout,
  };
}
