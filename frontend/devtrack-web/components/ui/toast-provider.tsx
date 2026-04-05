"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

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
  { accent: string; icon: string; iconClassName: string }
> = {
  success: {
    accent: "border-emerald-100",
    icon: "S",
    iconClassName: "bg-emerald-50 text-emerald-600",
  },
  error: {
    accent: "border-red-100",
    icon: "E",
    iconClassName: "bg-red-50 text-red-600",
  },
  info: {
    accent: "border-blue-100",
    icon: "I",
    iconClassName: "bg-blue-50 text-blue-600",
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
        {
          id,
          title,
          description,
          variant,
        },
      ]);

      window.setTimeout(() => removeToast(id), 3200);
    },
    [removeToast],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-3">
        {toasts.map((toast) => {
          const style = toastStyles[toast.variant ?? "info"];

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-[22px] border bg-white/95 p-4 shadow-xl shadow-slate-200/70 backdrop-blur ${style.accent}`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-semibold ${style.iconClassName}`}
                >
                  {style.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {toast.title}
                  </p>
                  {toast.description ? (
                    <p className="mt-1 text-sm text-slate-500">
                      {toast.description}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  className="rounded-full p-1 text-slate-300 transition hover:bg-slate-50 hover:text-slate-500"
                  aria-label="Dismiss notification"
                >
                  x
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
