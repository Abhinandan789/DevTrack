import { Card } from "@/components/ui/card";

export default function ApplicationsPage() {
  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-white to-slate-50">
        <h2 className="text-2xl font-semibold text-slate-950">Applications</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Track each role after you apply externally, update statuses, and keep
          notes in one place.
        </p>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.95fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-950">
                Pipeline Snapshot
              </h3>
              <p className="text-sm text-slate-400">
                Statuses stay consistent with the dashboard system.
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {[
              ["Applied", "bg-slate-100 text-slate-600"],
              ["Interview", "bg-blue-50 text-blue-700"],
              ["Offer", "bg-emerald-50 text-emerald-700"],
              ["Rejected", "bg-rose-50 text-rose-700"],
            ].map(([label, badge]) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-4 py-3"
              >
                <span className="text-sm font-medium text-slate-700">{label}</span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge}`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex min-h-[300px] flex-col items-center justify-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            A
          </div>
          <h3 className="mt-5 text-xl font-semibold text-slate-950">
            No applications yet
          </h3>
          <p className="mt-2 max-w-sm text-sm text-slate-500">
            Applied roles will appear here with notes, status, and the same
            badge system used on the dashboard.
          </p>
        </Card>
      </div>
    </div>
  );
}
