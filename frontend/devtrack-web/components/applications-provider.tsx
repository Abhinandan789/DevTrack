"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import { getApplications, type Application } from "@/services/applicationService";

type ApplicationsContextValue = {
  applications: Application[];
  setApplications: Dispatch<SetStateAction<Application[]>>;
  isLoading: boolean;
  error: string;
  refreshApplications: () => Promise<Application[]>;
};

const ApplicationsContext = createContext<ApplicationsContextValue | null>(null);

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshApplications = useCallback(async () => {
    setError("");
    setIsLoading(true);

    try {
      const nextApplications = await getApplications();
      setApplications(nextApplications);
      return nextApplications;
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : "Unable to load applications right now.";
      setError(message);
      throw loadError;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshApplications().catch(() => {
      // Error state is already stored in context for consumers to display.
    });
  }, [refreshApplications]);

  const value = useMemo(
    () => ({
      applications,
      setApplications,
      isLoading,
      error,
      refreshApplications,
    }),
    [applications, error, isLoading, refreshApplications],
  );

  return (
    <ApplicationsContext.Provider value={value}>
      {children}
    </ApplicationsContext.Provider>
  );
}

export function useApplications() {
  const context = useContext(ApplicationsContext);
  if (!context) {
    throw new Error("useApplications must be used within ApplicationsProvider.");
  }

  return context;
}
