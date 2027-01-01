"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  InfoIcon,
} from "@/components/ui/icons";

type ToastVariant = "success" | "error" | "info";

type ToastInput = {
  title: string;
  description?: string;
  variant?: ToastVariant;
};

type ToastItem = ToastInput & {
  id: string;
};

type ToastContextValue = {
  showToast: (toast: ToastInput) => void;
};

const toastStyles: Record<
  ToastVariant,
  { border: string; iconWrap: string; Icon: typeof InfoIcon }
> = {
  success: {
    border: "border-[var(--emerald-border)]",
    iconWrap: "bg-[var(--emerald-soft)] text-[var(--emerald)]",
    Icon: CheckCircleIcon,
  },
  error: {
    border: "border-[var(--rose-border)]",
    iconWrap: "bg-[var(--rose-soft)] text-[var(--rose)]",
    Icon: AlertCircleIcon,
  },
  info: {
    border: "border-[var(--accent-border)]",
    iconWrap: "bg-[var(--accent-soft)] text-[var(--accent)]",
    Icon: InfoIcon,
  },
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, variant = "info" }: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((current) => [
        ...current,
        { id, title, description, variant },
      ]);

      window.setTimeout(() => removeToast(id), 3500);
    },
    [removeToast],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-20 right-4 z-[300] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 lg:bottom-4 lg:top-auto">
        {toasts.map((toast) => {
          const style = toastStyles[toast.variant ?? "info"];
          const Icon = style.Icon;

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto animate-[fade-up_180ms_ease] rounded-xl border bg-[var(--bg-surface-elevated)] p-3.5 shadow-[var(--shadow-elevated)] ${style.border}`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {toast.title}
                  </p>
                  {toast.description ? (
                    <p className="mt-0.5 text-xs leading-5 text-[var(--text-secondary)]">
                      {toast.description}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  className="rounded-md p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  aria-label="Dismiss notification"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within ToastProvider.");
  }

  return context;
}
