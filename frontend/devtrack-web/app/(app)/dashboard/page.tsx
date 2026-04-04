import { Card } from "@/components/ui/card";

const stats = [
  {
    label: "Jobs Applied",
    value: "48",
    note: "+16% this week",
    icon: "A",
    tint: "from-blue-50 to-white",
    badge: "bg-blue-50 text-blue-600",
  },
  {
    label: "Interviews Scheduled",
    value: "12",
    note: "+5 this week",
    icon: "I",
    tint: "from-amber-50 to-white",
    badge: "bg-amber-50 text-amber-600",
  },
  {
    label: "Offers Received",
    value: "3",
    note: "+1 this week",
    icon: "O",
    tint: "from-emerald-50 to-white",
    badge: "bg-emerald-50 text-emerald-600",
  },
  {
    label: "Saved Jobs",
    value: "26",
    note: "+9 this week",
    icon: "S",
    tint: "from-indigo-50 to-white",
    badge: "bg-indigo-50 text-indigo-600",
  },
];

const recentApplications = [
  ["Product Engineer", "Google", "Interview", "Apr 3"],
  ["Software Engineer", "Stripe", "Applied", "Apr 2"],
  ["Frontend Engineer", "Vercel", "Offer", "Mar 31"],
  ["Platform Engineer", "Notion", "Rejected", "Mar 30"],
  ["Backend Engineer", "Linear", "Interview", "Mar 28"],
];

const statusBreakdown = [
  ["Applied", "24", "bg-slate-300", "w-full"],
  ["Interview", "12", "bg-blue-400", "w-2/3"],
  ["Offer", "3", "bg-emerald-400", "w-1/3"],
  ["Rejected", "9", "bg-rose-300", "w-1/2"],
];

const activity = [
  ["Applied to Google", "2m ago", "bg-blue-500"],
  ["Interview scheduled at Amazon", "1h ago", "bg-amber-400"],
  ["Saved Vercel frontend role", "2h ago", "bg-indigo-400"],
  ["Offer received from Bluesky", "Mar 21", "bg-emerald-500"],
];

const savedJobs = [
  ["OpenAI", "Applied · Product Engineer"],
  ["Plaid", "Saved · Backend Engineer"],
  ["Notion", "New · Web Engineer"],
];

export default function DashboardPage() {
  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className={`min-h-[148px] bg-gradient-to-br ${stat.tint}`}
          >
            <div className="flex h-full flex-col justify-between">
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-sm font-semibold text-slate-700 shadow-sm">
                  {stat.icon}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${stat.badge}`}
                >
                  {stat.note}
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                  {stat.label}
                </p>
                <p className="text-4xl font-semibold text-slate-950">{stat.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr_0.95fr]">
        <Card>
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Recent Applications
              </h2>
              <p className="text-sm text-slate-400">
                Latest roles you have moved forward.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-400">This week</span>
          </div>
          <div className="mt-5 space-y-3">
            {recentApplications.map(([title, company, status, date]) => (
              <div
                key={`${title}-${company}`}
                className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{title}</p>
                  <p className="text-xs text-slate-400">{company}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      status === "Interview"
                        ? "bg-blue-50 text-blue-700"
                        : status === "Offer"
                          ? "bg-emerald-50 text-emerald-700"
                          : status === "Rejected"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {status}
                  </span>
                  <span className="text-xs text-slate-400">{date}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Interview Calendar
              </h2>
              <p className="text-sm text-slate-400">April 2026</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
              3 upcoming
            </span>
          </div>
          <div className="mt-5 grid grid-cols-7 gap-2 text-center text-xs text-slate-400">
            {["M", "T", "W", "T", "F", "S", "S"].map((day) => (
              <span key={day}>{day}</span>
            ))}
            {Array.from({ length: 28 }, (_, index) => {
              const day = index + 1;
              const isHighlighted = [5, 13, 21].includes(day);

              return (
                <div
                  key={day}
                  className={`flex h-9 items-center justify-center rounded-xl ${
                    isHighlighted
                      ? day === 13
                        ? "bg-amber-100 text-amber-700"
                        : "bg-blue-50 text-blue-700"
                      : "text-slate-500"
                  }`}
                >
                  {day}
                </div>
              );
            })}
          </div>
          <div className="mt-5 space-y-3">
            {[
              ["Google", "Product Eng", "10:30 AM"],
              ["Amazon", "Frontend", "1:00 PM"],
              ["Vercel", "Web", "4:15 PM"],
            ].map(([company, role, time]) => (
              <div
                key={`${company}-${time}`}
                className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{company}</p>
                  <p className="text-xs text-slate-400">{role}</p>
                </div>
                <span className="text-xs font-medium text-blue-600">{time}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-slate-950">Status Breakdown</h2>
          <p className="text-sm text-slate-400">How the pipeline is moving.</p>
          <div className="mt-6 space-y-4">
            {statusBreakdown.map(([label, count, color, width]) => (
              <div key={label}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="text-slate-400">{count}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100">
                  <div className={`h-2.5 rounded-full ${color} ${width}`} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.45fr_1fr_0.8fr]">
        <Card>
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Applications Analytics
              </h2>
              <p className="text-sm text-slate-400">
                Jobs applied, interviews, and momentum this week.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-[22px] bg-slate-50/80 p-4">
            <div className="relative h-56 overflow-hidden rounded-[18px] bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(241,245,249,0.85))]">
              <div className="absolute inset-x-0 top-8 border-t border-dashed border-slate-200" />
              <div className="absolute inset-x-0 top-20 border-t border-dashed border-slate-200" />
              <div className="absolute inset-x-0 top-32 border-t border-dashed border-slate-200" />
              <div className="absolute inset-x-0 top-44 border-t border-dashed border-slate-200" />
              <div className="absolute inset-0">
                <svg
                  viewBox="0 0 520 220"
                  className="h-full w-full"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M20 150 C90 110, 120 120, 180 90 S300 40, 360 65 S450 110, 500 30"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M20 175 C85 170, 135 148, 190 140 S300 120, 360 110 S430 105, 500 82"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="8 8"
                  />
                </svg>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-7 text-center text-xs text-slate-400">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-slate-950">Activity Timeline</h2>
          <p className="text-sm text-slate-400">
            Recent actions across your search.
          </p>
          <div className="mt-6 space-y-4">
            {activity.map(([label, time, dotColor]) => (
              <div key={label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={`mt-1 h-2.5 w-2.5 rounded-full ${dotColor}`} />
                  <span className="mt-1 h-full w-px bg-slate-200" />
                </div>
                <div className="pb-2">
                  <p className="text-sm font-medium text-slate-800">{label}</p>
                  <p className="text-xs text-slate-400">{time}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">Saved Jobs</h2>
                <p className="text-sm text-slate-400">Quick view</p>
              </div>
              <span className="text-xs font-medium text-blue-600">Apply</span>
            </div>
            <div className="mt-4 space-y-3">
              {savedJobs.map(([company, detail]) => (
                <div
                  key={company}
                  className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-3 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{company}</p>
                    <p className="text-xs text-slate-400">{detail}</p>
                  </div>
                  <span className="text-xs font-medium text-blue-600">Apply</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-slate-950">Weekly Progress</h2>
            <p className="text-sm text-slate-400">14.9h of focus this week</p>
            <div className="mt-5 flex items-end gap-3">
              {[44, 68, 80, 54, 88, 72, 96].map((height, index) => (
                <div key={height} className="flex flex-1 flex-col items-center gap-2">
                  <div
                    className={`w-full rounded-full ${
                      index % 2 === 0 ? "bg-blue-500" : "bg-indigo-300"
                    }`}
                    style={{ height }}
                  />
                  <span className="text-[10px] text-slate-400">
                    {["M", "T", "W", "T", "F", "S", "S"][index]}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_1.85fr]">
        <Card className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            O
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              No applications yet for design roles this week.
            </h2>
            <p className="text-sm text-slate-400">
              Use saved jobs to build a shortlist and keep momentum visible.
            </p>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Loading state</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-4 animate-pulse rounded-full bg-slate-200"
              />
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
