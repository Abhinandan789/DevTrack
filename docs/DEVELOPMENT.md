# DevTrack — Development Guide

DevTrack is a job-application tracker with an ASP.NET Core 8 API and a Next.js 14 frontend.

```
backend/                 ASP.NET Core 8 Web API (Clean Architecture)
  DevTrack.Domain/       Entities + enums
  DevTrack.Application/  Services, DTOs, interfaces
  DevTrack.Infrastructure EF Core, repositories, JWT, job providers
  DevTrack.API/          Controllers, startup, Swagger
  DevTrack.Tests/        xUnit unit + integration tests
frontend/devtrack-web/   Next.js 14 (App Router) + TypeScript + Tailwind
```

## Backend

### Prerequisites

- .NET 8 SDK
- A PostgreSQL database (the app is configured for Neon; any Postgres works)
- `dotnet-ef` tool (for adding migrations): `dotnet tool install --global dotnet-ef`

### Configuration (environment variables)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes* | Postgres connection string, e.g. `postgres://user:pass@host:5432/db?sslmode=require`. Falls back to `ConnectionStrings:DefaultConnection`. |
| `Jwt__SecretKey` (or `JWT_SECRET_KEY`) | Yes* | JWT signing key, **at least 32 characters**. |
| `ASPNETCORE_ENVIRONMENT` | No | `Development` loads `appsettings.Development.json` (includes a dev-only JWT key). Defaults to `Production`. |
| `Adzuna__AppId`, `Adzuna__AppKey` | No | Free Adzuna API key for the extra Adzuna job source. Missing keys are handled gracefully — Adzuna results are simply skipped. |
| `Adzuna__Country` | No | Adzuna market code, defaults to `gb`. |
| `JobSync__IntervalMinutes` | No | How often the background worker re-caches jobs, defaults to `60`. |
| `RESEND_API_KEY` (or `Resend__ApiKey`) | No | Resend API key for email reminders. Missing keys are handled gracefully — reminders are skipped. |
| `Resend__FromEmail` | No | Sender address, defaults to `DevTrack <onboarding@resend.dev>`. |
| `Reminders__IntervalMinutes` | No | How often the reminder worker checks for emails, defaults to `60`. |

\* In `Development`, missing values fall back to placeholders / the dev key so the app can boot, but the database and JWT key **must** be real in `Production`.

### Run locally

```bash
cd backend
dotnet restore
dotnet run --project DevTrack.API
```

The API listens on `http://localhost:5165` (Swagger at `/swagger`). On startup the app automatically applies any pending EF migrations when a real `DATABASE_URL` is configured; set `Database:ApplyMigrationsOnStartup=false` to disable that.

### Job sources

The jobs feed is aggregated from four providers by `CompositeJobProvider`:

| Source | Key required | Notes |
|---|---|---|
| Arbeitnow | No | Tech-heavy feed with salary + tags (Arbeitnow `job-board-api`). |
| Adzuna | Free key | Keyword/location/salary search; skipped when no key is configured. |
| Remote OK | No | Tech-focused remote board; junk/placeholder entries are filtered out. |
| Remotive | No | Small generic feed, lowest priority. |

`?techOnly=true` on the jobs search filters results down to engineering/tech roles.

### Email reminders (optional — Resend)

Interview reminders and follow-up nudges are sent via [Resend](https://resend.com). Without a key everything keeps working; emails are simply skipped.

1. Create a free account at https://resend.com — free tier is 100 emails/day.
2. Create an API key at https://resend.com/api-keys (starts with `re_`).
3. Set `RESEND_API_KEY` in the environment (or `Resend:ApiKey` in `appsettings.json`).
4. Optional: add and verify a sending domain at https://resend.com/domains, then set `Resend:FromEmail` to something like `DevTrack <reminders@yourdomain.com>`.
5. To test the pipeline, call `POST /api/v1/notifications/test` from the app (Applications page → “Send test email”) or via Swagger.

Note: while testing with the default `onboarding@resend.dev` sender, Resend only delivers to the email address on your Resend account.

The reminder worker emails a digest when an interview is within 48 hours or an application has had no reply for 7+ days. Each item is only emailed once per state change, so running the worker frequently is safe.

### Adzuna setup (optional)

1. Create a free account at https://developer.adzuna.com/
2. Grab your `app_id` and `app_key` from the dashboard.
3. Set `Adzuna__AppId` / `Adzuna__AppKey` in the environment (or `Adzuna:AppId` / `Adzuna:AppKey` in `appsettings.json`).

### Adding a migration

```bash
cd backend
dotnet ef migrations add <MigrationName> \
  --project DevTrack.Infrastructure \
  --startup-project DevTrack.API
```

### Tests

```bash
cd backend
dotnet test DevTrack.sln
```

## Frontend

### Run locally

```bash
cd frontend/devtrack-web
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL -> http://localhost:5165/api/v1
npm run dev
```

Open http://localhost:3000. Useful commands: `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## API overview

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/v1/auth/register` | – | Create account (rate limited) |
| `POST /api/v1/auth/login` | – | Login, returns JWT (rate limited) |
| `GET /api/v1/jobs?keyword=&page=&techOnly=` | JWT | Search aggregated remote jobs |
| `POST /api/v1/jobs/save` | JWT | Save a job |
| `GET /api/v1/jobs/saved` | JWT | List saved jobs |
| `DELETE /api/v1/jobs/saved/{jobId}` | JWT | Remove a saved job |
| `POST /api/v1/applications/apply` | JWT | Track an application |
| `GET /api/v1/applications` | JWT | List applications |
| `GET /api/v1/applications/{id}` | JWT | Get one application |
| `PUT /api/v1/applications/{id}` | JWT | Update status / interview date / notes |
| `DELETE /api/v1/applications/{id}` | JWT | Delete an application |
| `GET /api/v1/searches` | JWT | List saved searches |
| `POST /api/v1/searches` | JWT | Save a search |
| `DELETE /api/v1/searches/{id}` | JWT | Delete a saved search |
| `POST /api/v1/notifications/test` | JWT | Send a test email to the signed-in user |
| `GET /health` | – | Liveness probe |
