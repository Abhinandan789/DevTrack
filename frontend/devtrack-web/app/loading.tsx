function LoadingCard() {
  return (
    <div className="rounded-[22px] border border-white/70 bg-white/90 p-4 shadow-md shadow-slate-200/70 backdrop-blur-sm">
      <div className="space-y-3 animate-pulse">
        <div className="h-4 w-24 rounded-full bg-slate-200" />
        <div className="h-8 w-2/3 rounded-full bg-slate-200" />
        <div className="h-20 rounded-[18px] bg-slate-100" />
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-6xl rounded-[28px] border border-white/70 bg-white/60 p-4 shadow-[0_24px_80px_-32px_rgba(15,23,42,0.3)] backdrop-blur-xl sm:p-5">
        <div className="rounded-[22px] border border-white/70 bg-white/90 px-4 py-4 shadow-md shadow-slate-200/70">
          <div className="flex items-center justify-between gap-4 animate-pulse">
            <div className="space-y-2">
              <div className="h-3 w-20 rounded-full bg-slate-200" />
              <div className="h-7 w-40 rounded-full bg-slate-200" />
            </div>
            <div className="h-11 w-28 rounded-full bg-slate-200" />
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[240px_1fr]">
          <div className="hidden rounded-[24px] border border-white/70 bg-white/90 p-4 shadow-md shadow-slate-200/70 lg:block">
            <div className="space-y-3 animate-pulse">
              <div className="h-16 rounded-[18px] bg-slate-100" />
              <div className="h-11 rounded-[18px] bg-slate-100" />
              <div className="h-11 rounded-[18px] bg-slate-100" />
              <div className="h-11 rounded-[18px] bg-slate-100" />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <LoadingCard key={index} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
