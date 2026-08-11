"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled application error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.22em] text-slate-400">
        DevTrack
      </p>
      <h2 className="text-2xl font-semibold text-slate-950">
        Something went wrong
      </h2>
      <p className="max-w-md text-sm text-slate-500">
        The page hit an unexpected error. Try again — if it keeps happening,
        refresh the page or check that the API is running.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
      >
        Try again
      </button>
    </div>
  );
}
