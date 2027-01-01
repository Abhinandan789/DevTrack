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

import { BrandMark } from "@/components/ui/icons";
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)]">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
          <BrandMark className="h-5 w-5" />
        </div>
        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent)]" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
