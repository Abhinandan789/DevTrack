"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AppSectionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error inside the app section:", error);
  }, [error]);

  return (
    <Card className="border-red-100 bg-red-50/60">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-red-700">
            This page hit an error
          </h2>
          <p className="mt-1 text-sm text-red-600">
            Something went wrong while loading this section. Try again — your
            data is safe.
          </p>
        </div>
        <Button variant="secondary" onClick={() => reset()}>
          Try again
        </Button>
      </div>
    </Card>
  );
}
