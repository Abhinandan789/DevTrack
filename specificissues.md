# DevTrack — Open Issues Tracker (26 Findings: 17 Resolved, 9 Open)

Full list of the **26 findings** from [architecture.html](architecture.html), organized by severity with checkboxes so you can track fixes as you go. For bugs #1–#10, see [fix.md](fix.md).

## Summary
| Severity | Total | Resolved | Open | Focus |
| --- | --- | --- | --- | --- |
| `SEC` | 5 | 3 | 2 | `.env.example` secret, dev JWT key in `appsettings.Development.json` |
| `BUG` | 7 | 6 | 1 | `ReminderWorker` single-instance assumption |
| `OUTDATED` | 5 | 0 | 5 | Unused/duplicate/older NuGet & npm packages |
| `PERF` | 1 | 1 | 0 | Shared `ApplicationsProvider` complete |
| `DEBT` | 8 | 7 | 1 | Monolithic `jobs/page.tsx` |
| **Total** | **26** | **17** | **9** | *(Item #1 is partially resolved — see details below)* |

---

## Security (`SEC` — 5)

- [ ] **1. `.env.example` secret *(partial — `backend/DevTrack.API/.env` already untracked in PR #13)***
  - **Module:** Docker & Compose Stack (`docker-compose.yml`, `.env.example`, `backend/DevTrack.API/.env`)
  - **Detail:** Root `.gitignore` ignores `.env`/`.env.*`/`node_modules/`/`.next/`, and `backend/DevTrack.API/.env` has been removed from git tracking in PR #13. Local unstaged `.env.example` still contains a pre-existing non-placeholder `CONTEXT_DEV_API_KEY` value (excluded from PR #13).
  - **Action:** Clear `CONTEXT_DEV_API_KEY=` in your local `.env.example` and rotate the key if live.

- [ ] **2. Hardcoded dev JWT key in `appsettings.Development.json`**
  - **Module:** `JwtTokenService` (`backend/DevTrack.Infrastructure/Services/Auth/JwtTokenService.cs`, `backend/DevTrack.API/appsettings.Development.json`)
  - **Detail:** A development-only signing key is committed in `appsettings.Development.json`. *(Note: the `.gitignore` part of the diagram note is already fixed via Bug #5.)*
  - **Action:** Confirm production always overrides via `JWT_SECRET_KEY`/`Jwt__SecretKey`; optionally move local dev key to `dotnet user-secrets`.

- [x] **3. Profile data not scoped per user**
  - **Module:** `profileService.ts` (`frontend/devtrack-web/services/profileService.ts`)
  - **Detail:** Fixed — `localStorage` key is now scoped as `devtrack-profile:{userId}` via JWT `sub`/`nameidentifier` and cleared on logout.

- [x] **4. JWT moved from `localStorage` to `HttpOnly` cookie** *(node: `ProtectedLayout & useAuth`)*
  - **Module:** `AuthCookies.cs`, `Program.cs`, `AuthController.cs`, `utils/apiClient.ts`, `components/protected-layout.tsx`, `hooks/useAuth.ts`, `components/navbar.tsx`, `app/(auth)/login/page.tsx`, `next.config.mjs`
  - **Detail:** Fixed — `POST /auth/login` sets an `HttpOnly`, `SameSite=Lax` cookie (`devtrack_auth`, `Secure` when HTTPS / `X-Forwarded-Proto: https`), `POST /auth/logout` clears it, `JwtBearer` falls back to the cookie when no `Authorization: Bearer` header is present, CORS enables `AllowCredentials()`, `next.config.mjs` supports optional same-origin `API_PROXY_TARGET` rewrites, and the frontend checks auth via `GET /auth/me` with `credentials: "include"`.

- [x] **5. XSS-accessible JWT in `localStorage`** *(node: `Browser localStorage`)*
  - **Module:** `window.localStorage` (`'devtrack-profile:{userId}'`)
  - **Detail:** Fixed — JWT is no longer stored in `localStorage` (#4), and the cached profile remains scoped per user and cleared on logout (#3).

---

## Bugs (`BUG` — 7)

- [x] **6. Inaccurate status change timestamps (#4.4)**
  - **Module:** `Application` entity, `20270101054621_AddApplicationUpdatedAt` (applied to `DevTrack_2`), `ApplicationResponse`, `RecentActivity.tsx`
  - **Detail:** Fixed — `UpdatedAt` is persisted on create/update and used by `RecentActivity.tsx` (falling back to `appliedAt`).

- [x] **7. Fake `"Member Since"` date in `ProfileModal` (#4.2)**
  - **Module:** `AuthController` (`GET /api/v1/auth/me`, `[DisableRateLimiting]`), `authService.ts`, `navbar.tsx`
  - **Detail:** Fixed — `ProfileModal` now fetches real `user.createdAt` from `/auth/me`.

- [x] **8. Past interviews shown as `"Interview focus"`**
  - **Module:** Sidebar (`frontend/devtrack-web/components/sidebar.tsx`)
  - **Detail:** Fixed — filters interviews to `interviewDate >= startOfToday`.

- [x] **9. `Content-Type` always set to `application/json`**
  - **Module:** `apiClient.ts` (`frontend/devtrack-web/utils/apiClient.ts`)
  - **Detail:** Fixed — sets `Content-Type: application/json` and serializes `body` only when `options.body !== undefined` and not `FormData`.

- [x] **10. Resume upload/download bypasses `apiClient` 401 handler**
  - **Module:** `resumeService.ts` (`frontend/devtrack-web/services/resumeService.ts`), `apiClient.ts`
  - **Detail:** Fixed — removed duplicate `getBaseUrl()`/`getToken()` helpers; `uploadResume()` uses `apiClient.put()` with `FormData` support and `downloadResume()` uses `apiClient.getBlob()`, sharing `credentials: "include"` and the 401 redirect handler.

- [ ] **11. `ReminderWorker` not safe for multi-replica deployments**
  - **Module:** `ReminderWorker` (`backend/DevTrack.API/Workers/ReminderWorker.cs`)
  - **Detail:** Explicitly documented single-instance assumption — reminder timestamps are updated *after* emails are sent, so horizontal scaling can double-send digest emails.
  - **Action:** Keep API at 1 replica, or claim rows atomically in Postgres before sending.

- [x] **12. Rescheduling an interview does not re-arm the reminder**
  - **Module:** `ApplicationService` (`backend/DevTrack.Application/Services/Application/ApplicationService.cs`)
  - **Detail:** Fixed — clears `LastInterviewReminderSentAt = null` whenever normalized `InterviewDate` changes.

---

## Outdated / Unused Dependencies (`OUTDATED` — 5)

- [ ] **13. Next.js `14.2.35`, React `18.3.1`, and EOL ESLint `^8`**
  - **Module:** `frontend/devtrack-web/package.json`
  - **Detail:** Major versions behind current Next.js and React releases; ESLint `^8` is end-of-life.
  - **Action:** Plan a dedicated upgrade (React 19 + Next 15/16 + ESLint 9 flat config) when ready.

- [ ] **14. Unused `tailwind.config.ts` (v3 format)**
  - **Module:** `frontend/devtrack-web/tailwind.config.ts`
  - **Detail:** App uses `tailwindcss ^4` with `@tailwindcss/postcss` and `@import "tailwindcss"` in `globals.css`, so `tailwind.config.ts` is ignored dead config.
  - **Action:** Delete `tailwind.config.ts` (or migrate any future theme tokens into `@theme` in `globals.css`).

- [ ] **15. Unused NuGet package: `JWT` `8.9.0`**
  - **Module:** `backend/DevTrack.Infrastructure/DevTrack.Infrastructure.csproj`
  - **Detail:** Zero references anywhere in the backend; app uses `System.IdentityModel.Tokens.Jwt` instead.
  - **Action:** Remove `<PackageReference Include="JWT" Version="8.9.0" />`.

- [ ] **16. `IdentityModel` / `Jwt` `7.1.2` version lag**
  - **Module:** `backend/DevTrack.Infrastructure/DevTrack.Infrastructure.csproj`
  - **Detail:** `System.IdentityModel.Tokens.Jwt` and `Microsoft.IdentityModel.Tokens` are pinned at `7.1.2`, behind newer `7.x`/`8.x` releases.
  - **Action:** Upgrade both packages together and run `dotnet test`.

- [ ] **17. NuGet patch drift & duplicate package references**
  - **Module:** `DevTrack.API.csproj`, `DevTrack.Application.csproj`, `DevTrack.Infrastructure.csproj`
  - **Detail:** `EF Core 8.0.11` vs `JwtBearer 8.0.12` vs `OpenApi 8.0.23`; `BCrypt.Net-Next 4.1.0` is referenced in both `API` and `Application`; `Microsoft.EntityFrameworkCore.Design` is in both `API` and `Infrastructure`.
  - **Action:** Remove redundant references and align `Microsoft.*` 8.0 patch versions.

---

## Performance (`PERF` — 1)

- [x] **18. Duplicate `/applications` fetches (#4.3)**
  - **Module:** `ApplicationsProvider` (`components/applications-provider.tsx`), `app/(app)/layout.tsx`, `Sidebar`, `Dashboard`, `Applications`, `Calendar`, `Jobs`, `Saved`
  - **Detail:** Fixed (Option A) — single shared context fetches `/applications` once per authenticated layout and keeps all pages/sidebars in sync.

---

## Tech Debt & Pending Ops (`DEBT` — 8)

- [x] **19. Apply `AddUniqueConstraints` migration** *(node: `AppDbContext & Migrations`)*
  - **Module:** `backend/DevTrack.Infrastructure/Migrations/20270101041610_AddUniqueConstraints.cs`
  - **Detail:** Applied to `DevTrack_2` (`fragrant-river-64348590`, branch `production`, DB `neondb`) alongside all 6 earlier migrations.

- [x] **20. Apply `AddUniqueConstraints` migration** *(node: `PostgreSQL Database`)*
  - **Module:** PostgreSQL DB (`DevTrack_2`)
  - **Detail:** Verified live unique indexes: `IX_Users_Email`, `IX_SavedJobs_UserId_JobId`, `IX_Applications_UserId_JobId`, `IX_UserProfiles_UserId`.

- [ ] **21. Monolithic 1,229-line `jobs/page.tsx`**
  - **Module:** `frontend/devtrack-web/app/(app)/jobs/page.tsx`
  - **Detail:** Combines search, filters, saved searches, bulk actions, profile modal, and resume upload/download/parse in one client component.
  - **Action:** Split into focused sub-components/hooks (e.g. `JobCard`, `SavedSearchesBar`, `ProfileResumeModal`).

- [x] **22. `ApiResponse<T>` duplicated in 6 frontend services**
  - **Module:** `utils/apiClient.ts` + `frontend/devtrack-web/services/*.ts`
  - **Detail:** Fixed — exported `ApiResponse<T>` from `utils/apiClient.ts` and imported it across all frontend services.

- [x] **23. `profileService.ts` persisted to backend database**
  - **Module:** `UserProfile`, `AddProfileDetails` migration, `ProfileDetailsResponse`/`UpdateProfileRequest`, `UserRepository`, `ProfileService`, `ProfileController`, `profileService.ts`, `jobs/applications/saved` pages
  - **Detail:** Fixed — added `FullName`, `ContactEmail`, `Phone`, `ResumeSummary`, and `CoverLetter` columns on `UserProfiles`, added `GET`/`PUT /api/v1/profile`, preserved resume/details independently on update/delete, and synced frontend pages with `fetchProfile()`/`saveProfileToServer()`. *(Run `dotnet ef database update` or restart the API to apply the `AddProfileDetails` migration.)*

- [x] **24. `GetUserId()` duplicated across 5 controllers**
  - **Module:** `ApiControllerBase.cs` + `Jobs`, `Applications`, `SavedSearches`, `Profile`, and `Notifications` controllers
  - **Detail:** Fixed — moved `protected Guid GetUserId()` into `ApiControllerBase.cs` and removed all 5 duplicate copies.

- [x] **25. `MD5.HashData` replaced with SHA-256 for deterministic job GUIDs**
  - **Module:** `backend/DevTrack.Infrastructure/Services/Jobs/RemoteJobsApiProvider.cs`
  - **Detail:** Fixed — switched `CreateDeterministicGuid` from `MD5.HashData` to `SHA256.HashData` truncated to 16 bytes (note: newly generated job IDs differ from legacy MD5-derived IDs).

- [x] **26. Automated frontend tests added**
  - **Module:** `frontend/devtrack-web/` (`vitest.config.ts`, `tests/*.test.ts`, `package.json`) & `.github/workflows/build.yml`
  - **Detail:** Fixed — added Vitest v3 + jsdom with 23 unit tests covering `utils/auth.ts` (including redirect sanitization), `utils/apiClient.ts`, `services/resumeService.ts`, and `services/profileService.ts`, and wired `npm test` into the CI frontend job.
