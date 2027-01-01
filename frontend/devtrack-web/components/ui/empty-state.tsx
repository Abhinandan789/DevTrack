import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  description: string;
  ctaHref?: string;
  ctaLabel?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  ctaHref,
  ctaLabel,
}: EmptyStateProps) {
  return (
    <Card className="flex min-h-[280px] flex-col items-center justify-center rounded-3xl text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-[var(--tint-coral)] text-[var(--accent)]">
        {icon}
      </div>
      <h3 className="font-display mt-4 text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-[var(--text-secondary)]">{description}</p>
      {ctaHref && ctaLabel ? (
        <Link href={ctaHref} className="mt-5">
          <Button variant="primary">{ctaLabel}</Button>
        </Link>
      ) : null}
    </Card>
  );
}
