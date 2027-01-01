"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import { getApplications, type Application } from "@/services/applicationService";

type ApplicationsContextValue = {
  applications: Application[];
  appliedJobIds: Set<string>;
  applicationsByJobId: Map<string, Application>;
  setApplications: Dispatch<SetStateAction<Application[]>>;
  isLoading: boolean;
  error: string;
  refreshApplications: () => Promise<Application[]>;
};

const ApplicationsContext = createContext<ApplicationsContextValue | null>(null);

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const [applications, setApplicationsState] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const mutationVersionRef = useRef(0);
  const refreshRequestIdRef = useRef(0);
  const localWritesRef = useRef<Map<string, Application>>(new Map());
  const localDeletesRef = useRef<Set<string>>(new Set());

  const setApplications = useCallback<Dispatch<SetStateAction<Application[]>>>(
    (updater) => {
      mutationVersionRef.current += 1;
      setApplicationsState((current) => {
        const next = typeof updater === "function" ? updater(current) : updater;
        const currentById = new Map(current.map((item) => [item.id, item]));
        const nextIds = new Set(next.map((item) => item.id));

        for (const item of next) {
          const prev = currentById.get(item.id);
          if (!prev || prev !== item) {
            localWritesRef.current.set(item.id, item);
            localDeletesRef.current.delete(item.id);
          }
        }

        for (const id of currentById.keys()) {
          if (!nextIds.has(id)) {
            localDeletesRef.current.add(id);
            localWritesRef.current.delete(id);
          }
        }

        return next;
      });
    },
    [],
  );

  const refreshApplications = useCallback(async () => {
    const requestId = ++refreshRequestIdRef.current;
    const startVersion = mutationVersionRef.current;
    setError("");
    setIsLoading(true);

    try {
      const nextApplications = await getApplications();

      // Ignore out-of-order refresh responses.
      if (requestId !== refreshRequestIdRef.current) {
        return nextApplications;
      }

      if (mutationVersionRef.current === startVersion) {
        localWritesRef.current.clear();
        localDeletesRef.current.clear();
        setApplicationsState(nextApplications);
        return nextApplications;
      }

      // Reconcile server snapshot with local writes/deletes performed while refreshing.
      const merged: Application[] = [];
      const seenIds = new Set<string>();

      for (const item of nextApplications) {
        if (localDeletesRef.current.has(item.id)) {
          continue;
        }
        const localOverride = localWritesRef.current.get(item.id);
        merged.push(localOverride ?? item);
        seenIds.add(item.id);
      }

      for (const [id, localItem] of localWritesRef.current.entries()) {
        if (!seenIds.has(id) && !localDeletesRef.current.has(id)) {
          merged.push(localItem);
        }
      }

      setApplicationsState(merged);
      return merged;
    } catch (loadError) {
      if (requestId === refreshRequestIdRef.current) {
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Unable to load applications right now.";
        setError(message);
      }
      throw loadError;
    } finally {
      if (requestId === refreshRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refreshApplications().catch(() => {
      // Error state is already stored in context for consumers to display.
    });
  }, [refreshApplications]);

  const applicationsByJobId = useMemo(
    () => new Map(applications.map((item) => [item.jobId, item])),
    [applications],
  );

  const appliedJobIds = useMemo(
    () => new Set(applicationsByJobId.keys()),
    [applicationsByJobId],
  );

  const value = useMemo(
    () => ({
      applications,
      appliedJobIds,
      applicationsByJobId,
      setApplications,
      isLoading,
      error,
      refreshApplications,
    }),
    [
      applications,
      applicationsByJobId,
      appliedJobIds,
      error,
      isLoading,
      refreshApplications,
      setApplications,
    ],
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
