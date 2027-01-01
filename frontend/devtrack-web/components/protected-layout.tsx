"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getCurrentUser,
  logoutRequest,
  type CurrentUser,
} from "@/services/authService";
import { clearProfile } from "@/services/profileService";
import { buildUserDisplay, type AuthUser } from "@/utils/auth";

export type AuthContextValue = {
  user: CurrentUser | null;
  authUser: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<CurrentUser | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthContext() {
  return useContext(AuthContext);
}

type ProtectedLayoutProps = {
  children: React.ReactNode;
};

export function ProtectedLayout({ children }: ProtectedLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  const refreshUser = useCallback(async () => {
    const current = await getCurrentUser();
    setUser(current);
    return current;
  }, []);

  useEffect(() => {
    let cancelled = false;

    getCurrentUser()
      .then((current) => {
        if (cancelled) {
          return;
        }
        setUser(current);
        setIsReady(true);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  const logout = useCallback(async () => {
    clearProfile(user?.id);
    setUser(null);

    try {
      await logoutRequest();
    } catch {
      // Proceed to /login even if the logout request fails (e.g. session already expired).
    }

    router.push("/login");
  }, [router, user?.id]);

  const authUser = useMemo(
    () => (user ? buildUserDisplay(user.name, user.email) : null),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authUser,
      isLoading: !isReady,
      isAuthenticated: Boolean(user),
      logout,
      refreshUser,
    }),
    [authUser, isReady, logout, refreshUser, user],
  );

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
          Checking authentication...
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
