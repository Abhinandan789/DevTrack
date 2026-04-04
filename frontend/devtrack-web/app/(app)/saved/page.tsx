import { Card } from "@/components/ui/card";

export default function SavedPage() {
  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-white to-slate-50">
        <h2 className="text-2xl font-semibold text-slate-950">Saved Jobs</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Keep a shortlist of promising roles here, then move them into the
          applications pipeline when you apply externally.
        </p>
      </Card>

      <Card className="flex min-h-[320px] flex-col items-center justify-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          S
        </div>
        <h3 className="mt-5 text-xl font-semibold text-slate-950">
          No saved jobs yet
        </h3>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          Save roles from the Jobs page to build your shortlist and decide what
          to apply for next.
        </p>
      </Card>
    </div>
  );
}
