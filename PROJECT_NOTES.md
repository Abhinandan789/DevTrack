# DevTrack — Project Notes & Architecture Summary

Quick reference for future sessions. For the interactive diagram, open [architecture.html](architecture.html) in a browser. For the full bug-fix changelog and diffs, see [fix.md](fix.md).

## Overview
**DevTrack** is a full-stack job discovery and application-tracking web app built with:
- **Frontend**: Next.js `14.2.35` (App Router, `output: "standalone"`), React `18.3.1`, TypeScript `5`, Tailwind CSS `v4` (`frontend/devtrack-web/`)
- **Backend**: .NET 8 Clean Architecture (`backend/DevTrack.sln`) — `API`, `Application`, `Domain`, `Infrastructure`, `Tests`
- **Database**: PostgreSQL (Neon serverless in prod via `DATABASE_URL`; `postgres:16-alpine` in `docker-compose.local.yml`)
- **Deployment**: Docker Compose (`docker-compose.yml` + `docker-compose.local.yml`), CI in `.github/workflows/{build,pr-review}.yml`
- **Latest verification**: `dotnet test backend/DevTrack.sln --no-restore` (**100/100 passed**); `tsc --noEmit` (**0 errors**)

## Entry Points & Ports
| Component | Entry Point | Default Port |
| --- | --- | --- |
| Frontend Web | `frontend/devtrack-web/app/layout.tsx` (`/` → `/dashboard`) | `3000` |
| Backend API | `backend/DevTrack.API/Program.cs` (`/health`, `/swagger` in Dev) | `5165` (container `:80`) |
| PostgreSQL (local) | `docker-compose.local.yml` | `5432` |

## Directory Map
- `frontend/devtrack-web/app/` — `(auth)/{login,register}`, `(app)/{dashboard,jobs,saved,applications,calendar}`
- `frontend/devtrack-web/components/` — `navbar.tsx` (working search → `/jobs?keyword=...`), `sidebar.tsx`, `protected-layout.tsx`, `dashboard/*`, `ui/*`
- `frontend/devtrack-web/hooks/useAuth.ts`, `utils/{apiClient,auth}.ts` (client-side JWT `exp` check enabled)
- `frontend/devtrack-web/services/` — `authService`, `jobService`, `applicationService`, `searchService`, `notificationService`, `resumeService`, `profileService` (`localStorage` only)
- `backend/DevTrack.API/` — 6 controllers (`/api/v1/{auth,jobs,applications,searches,profile,notifications}`), `ReminderWorker`, `Common/Api{ControllerBase,Response}.cs` (`401`/`403` helpers added)
- `backend/DevTrack.Application/` — 6 services (`Auth`, `Jobs` + `TechJobFilter`, `Application`, `SavedSearch`, `Profile`, `Reminder`), 12 interfaces, DTOs
- `backend/DevTrack.Domain/` — Entities (`User`, `Job`, `Application`, `SavedJob`, `SavedSearch`, `UserProfile`), `ApplicationStatus` enum (`Applied=0, Interview=1, Rejected=2, Offer=3`)
- `backend/DevTrack.Infrastructure/` — `AppDbContext` (7 EF migrations, all applied to `DevTrack_2` / `fragrant-river-64348590`), `UserRepository`, `ApplicationRepository`, `JwtTokenService`, `ResendEmailService`, `HeuristicResumeParser`, `CompositeJobProvider` + 4 job providers
- `backend/DevTrack.Tests/` — 14 xUnit + Moq test files (100 passing backend tests; no frontend tests)

> **Removed infrastructure (Bug #10, Option B):** `JobSyncWorker`, `JobSyncService`, `IJobSyncService`, `IsBackgroundSync`, and `JobSync:IntervalMinutes` were removed because `JobsService.SearchJobsAsync` queries live providers directly and the hourly worker woke Neon Postgres unnecessarily. The `Jobs` table remains as the FK backing store for `SavedJobs` and `Applications`.

## External APIs
- **Remotive** (`https://remotive.com/api/remote-jobs`) — free, no key
- **RemoteOK** (`https://remoteok.com/api`) — free, no key (filters placeholder rows)
- **Arbeitnow** (`https://www.arbeitnow.com/api/job-board-api`) — free, no key
- **Adzuna** (`https://api.adzuna.com/v1/api/jobs/{country}/search/1`) — optional key (`ADZUNA_APP_ID` / `ADZUNA_APP_KEY`); country configured via `Adzuna:Country`
- **Resend** (`https://api.resend.com/emails`) — optional key (`RESEND_API_KEY`), sends digest emails + base64 resume attachments

## Fixed Issues (See [fix.md](fix.md) for Diffs)
1. **#1 Adzuna config mismatch** — Moved `Country` from `AdzunaApi` to `Adzuna` in `appsettings.json`.
2. **#2 Wrong HTTP status codes** — Added `UnauthorizedResponse` (`401`) & `ForbiddenResponse` (`403`); fixed `AuthController.Login` (`401`) and `ApplicationsController` (`403`/`404`).
3. **#3 Logging bug** — Fixed `ResendEmailService.cs` to use `{StatusCode}` with `(int)response.StatusCode`.
4. **#4.1 Navbar search bar** — Replaced static `<div>` with working `<form>`/`<input>` routing to `/jobs?keyword=...` (read on mount in `jobs/page.tsx`).
5. **#5 Root `.gitignore`** — Added `.env`, `.env.*`, `!.env.example`, `node_modules/`, `.next/`.
6. **#6 Open redirect** — Validated `?redirect=` in `login/page.tsx` starts with `/` (not `//` or `/\`).
7. **#7 HTML injection** — Escaped `name` with `Escape(name)` in `ReminderService.BuildDigest()`.
8. **#8 DB unique constraints** — Added unique indexes for `Users.Email`, `SavedJobs.(UserId,JobId)`, `Applications.(UserId,JobId)` in `AppDbContext.cs` and applied `20270101041610_AddUniqueConstraints.cs` to `DevTrack_2` (`fragrant-river-64348590`).
9. **#9 JWT `exp` checks (Option A)** — Added `isTokenExpired()` in `utils/auth.ts`, enforced in `protected-layout.tsx` & `useAuth.ts`; noted future `HttpOnly` cookie upgrade path.
10. **#10 Unused job sync (Option B)** — Removed `JobSyncWorker`, `JobSyncService`, `IJobSyncService`, `IsBackgroundSync`, and `JobSync` config/docs.

## Open Issues & Outdated Dependencies
### Pending Fixes / Risks
- **#4.2** `ProfileModal` displays `new Date()` for "Member since" instead of real user `CreatedAt`.
- **#4.3** `Sidebar` fetches `/applications` independently (duplicate requests) and shows past interviews.
- **#4.4** `RecentActivity` reuses `appliedAt` for status updates (no `UpdatedAt` column on `Application`).
- **`backend/DevTrack.API/.env` is tracked in git** — run `git rm --cached backend/DevTrack.API/.env` to untrack (rotate secrets if real).
- **Neon DB linked:** `.neon` is pinned to `DevTrack_2` (`fragrant-river-64348590`, `aws-eu-west-2`, branch `production`, DB `neondb`). Local Windows User `DATABASE_URL` updated to the pooled endpoint; all 7 EF Core migrations are applied (legacy `orange-truth-78842145` is no longer used).
- **Live deployment topology:** Vercel `dev-track` (`https://dev-track-seven.vercel.app`) → Render API (`https://devtrack-9xxg.onrender.com/api/v1`) → Neon `DevTrack_2` (ensure `DATABASE_URL` is updated in the Render dashboard). Railway currently only hosts `JustDoIt` (`reasonable-flow`), not DevTrack.
- **`.env.example` unstaged secret:** pre-existing non-placeholder `CONTEXT_DEV_API_KEY` value spotted in the working tree (clear before committing; rotate if live).
- **Auth storage tradeoff:** JWT stays in `localStorage` (XSS-accessible) by design for separate-origin deploys; upgrade to `HttpOnly`/`Secure`/`SameSite` cookies when same-origin/proxied.
- **Reminder quirks:** `ReminderWorker` assumes a single API replica; rescheduling `InterviewDate` doesn't clear `LastInterviewReminderSentAt`.
- **Client API gaps:** `resumeService.ts` bypasses `apiClient` 401 handling; `profileService.ts` `devtrack-profile` is `localStorage`-only and unscoped across accounts; `apiClient.ts` always sends `Content-Type: application/json`.

### Outdated / Unused / Tech Debt
- `JWT` `8.9.0` in `DevTrack.Infrastructure.csproj` is **unused**.
- `System.IdentityModel.Tokens.Jwt` / `Microsoft.IdentityModel.Tokens` `7.1.2` lag behind `JwtBearer` `8.0.12`.
- Duplicate package refs: `BCrypt.Net-Next` (`API` + `Application`), `EF Core Design` (`API` + `Infrastructure`); patch drift (`8.0.11` / `8.0.12` / `8.0.23`).
- `next` `14.2.35`, `react` `18.3.1`, `eslint` `^8` (EOL); `tailwind.config.ts` (v3 format) is unused with Tailwind `v4`.
- Refactoring debt: `jobs/page.tsx` is ~1,216 LOC; `GetUserId()` duplicated across 5 controllers; `ApiResponse<T>` duplicated in 6 frontend services; `RemoteJobsApiProvider` uses `MD5.HashData` for deterministic GUIDs; zero frontend tests.
