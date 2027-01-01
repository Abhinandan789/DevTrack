export default function Loading() {
  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      <aside className="hidden w-[248px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3 lg:block">
        <div className="animate-pulse space-y-3">
          <div className="h-9 w-36 rounded-lg bg-[var(--bg-surface-2)]" />
          <div className="h-9 rounded-lg bg-[var(--bg-surface-2)]" />
          <div className="mt-6 space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-9 rounded-lg bg-[var(--bg-surface-2)]" />
            ))}
          </div>
        </div>
      </aside>

      <div className="flex-1">
        <div className="h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-3">
          <div className="flex animate-pulse items-center justify-between">
            <div className="h-5 w-28 rounded bg-[var(--bg-surface-2)]" />
            <div className="h-8 w-24 rounded-lg bg-[var(--bg-surface-2)]" />
          </div>
        </div>
        <div className="mx-auto grid max-w-[1440px] gap-4 p-6 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
