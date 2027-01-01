# DevTrack — Open Issues Tracker (26 Findings)

Full list of the **26 findings** currently shown in [architecture.html](architecture.html), organized by severity with checkboxes so you can track fixes as you go. For already-fixed bugs (#1–#10), see [fix.md](fix.md).

## Summary
| Severity | Count | Focus |
| --- | --- | --- |
| `SEC` | 5 | Secrets hygiene, `localStorage` JWT / profile isolation |
| `BUG` | 7 | UI accuracy, `apiClient`/`resumeService` gaps, reminder edge cases |
| `OUTDATED` | 5 | Unused/duplicate/older NuGet & npm packages |
| `PERF` | 1 | Duplicate frontend `/applications` fetches |
| `DEBT` | 8 | Pending migration apply, refactoring, missing frontend tests |
| **Total** | **26** | *(~21 unique underlying items; 3 pairs appear on 2 related nodes)* |

---

## Security (`SEC` — 5)

- [ ] **1. `backend/DevTrack.API/.env` tracked & `.env.example` secret**
  - **Module:** Docker & Compose Stack (`docker-compose.yml`, `.env.example`, `backend/DevTrack.API/.env`)
  - **Detail:** Root `.gitignore` now ignores `.env`/`.env.*`/`node_modules/`/`.next/`, but `backend/DevTrack.API/.env` is still tracked in git. `.env.example` also contains a pre-existing non-placeholder `CONTEXT_DEV_API_KEY` value.
  - **Action:** Run `git rm --cached backend/DevTrack.API/.env`, clear `CONTEXT_DEV_API_KEY=` in `.env.example`, and rotate any live secrets.

- [ ] **2. Hardcoded dev JWT key in `appsettings.Development.json`**
  - **Module:** `JwtTokenService` (`backend/DevTrack.Infrastructure/Services/Auth/JwtTokenService.cs`, `backend/DevTrack.API/appsettings.Development.json`)
  - **Detail:** A development-only signing key is committed in `appsettings.Development.json`. *(Note: the `.gitignore` part of the diagram note is already fixed via Bug #5.)*
  - **Action:** Confirm production always overrides via `JWT_SECRET_KEY`/`Jwt__SecretKey`; optionally move local dev key to `dotnet user-secrets`.

- [ ] **3. Profile data not scoped per user**
  - **Module:** `profileService.ts` (`frontend/devtrack-web/services/profileService.ts`)
  - **Detail:** Job-seeker profile text (`name`, `email`, `phone`, `resume` notes, `coverLetter`) is stored globally under `localStorage["devtrack-profile"]` — switching accounts on the same browser leaks the previous user's data.
  - **Action:** Key `devtrack-profile` by user ID (or clear on logout, or persist to backend DB).

- [ ] **4. JWT in `localStorage` — future `HttpOnly` cookie upgrade** *(node: `ProtectedLayout & useAuth`)*
  - **Module:** `frontend/devtrack-web/components/protected-layout.tsx`, `hooks/useAuth.ts`, `utils/auth.ts`
  - **Detail:** `exp` is now checked client-side (Bug #9 Option A), but the token stays JS/XSS-accessible until frontend and API share an origin or proxy with `HttpOnly`/`Secure`/`SameSite` cookies.
  - **Action:** Upgrade to `HttpOnly` cookies once frontend and API are co-hosted behind the same domain/proxy.

- [ ] **5. XSS-accessible JWT & unscoped profile key** *(node: `Browser localStorage`)*
  - **Module:** `window.localStorage` (`'token'`, `'devtrack-profile'`)
  - **Detail:** Data-layer counterpart to #3 and #4 above — highlights both keys stored in browser `localStorage`.

---

## Bugs (`BUG` — 7)

- [ ] **6. Inaccurate status change timestamps (#4.4)**
  - **Module:** Dashboard Page / `RecentActivity.tsx` (`frontend/devtrack-web/components/dashboard/RecentActivity.tsx`)
  - **Detail:** Reuses `item.appliedAt` for `"Status updated to Interview"` and `"Offer in progress"` because the backend `Application` entity has no `UpdatedAt` column.
  - **Action:** Add `UpdatedAt` to `Application` + migration + DTO, then use it in `RecentActivity.tsx`.

- [ ] **7. Fake `"Member Since"` date in `ProfileModal` (#4.2)**
  - **Module:** Navbar (`frontend/devtrack-web/components/navbar.tsx`)
  - **Detail:** `ProfileModal` displays the current month/year (`new Date()`) instead of the user's real `CreatedAt` date.
  - **Action:** Include `CreatedAt` in a `/me` endpoint or JWT claim and display it in `ProfileModal`.

- [ ] **8. Past interviews shown as `"Interview focus"`**
  - **Module:** Sidebar (`frontend/devtrack-web/components/sidebar.tsx`)
  - **Detail:** Filters `status === 1 && interviewDate` without checking `interviewDate >= now`, so past interviews remain pinned as upcoming focus.
  - **Action:** Filter to future (or today+) interview dates when picking the focus card.

- [ ] **9. `Content-Type` always set to `application/json`**
  - **Module:** `apiClient.ts` (`frontend/devtrack-web/utils/apiClient.ts`)
  - **Detail:** Sends `Content-Type: application/json` even on `GET`/`DELETE` requests with no body, and skips falsy bodies (`options.body ? ...`).
  - **Action:** Only set `Content-Type` when `options.body !== undefined`.

- [ ] **10. Resume upload/download bypasses `apiClient` 401 handler**
  - **Module:** `resumeService.ts` (`frontend/devtrack-web/services/resumeService.ts`)
  - **Detail:** `uploadResume()` and `downloadResume()` duplicate `getBaseUrl()`/`getToken()` and call raw `fetch()`, skipping automatic `401` token clearing and `/login` redirect.
  - **Action:** Reuse shared base URL / token / 401 redirect helper from `apiClient.ts`.

- [ ] **11. `ReminderWorker` not safe for multi-replica deployments**
  - **Module:** `ReminderWorker` (`backend/DevTrack.API/Workers/ReminderWorker.cs`)
  - **Detail:** Explicitly documented single-instance assumption — reminder timestamps are updated *after* emails are sent, so horizontal scaling can double-send digest emails.
  - **Action:** Keep API at 1 replica, or claim rows atomically in Postgres before sending.

- [ ] **12. Rescheduling an interview does not re-arm the reminder**
  - **Module:** `ApplicationService` (`backend/DevTrack.Application/Services/Application/ApplicationService.cs`)
  - **Detail:** `UpdateStatusAsync()` updates `InterviewDate` without clearing `LastInterviewReminderSentAt`, so rescheduled interviews may never trigger a new reminder.
  - **Action:** Clear `LastInterviewReminderSentAt = null` when `InterviewDate` changes.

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

- [ ] **18. Duplicate `/applications` fetches (#4.3)**
  - **Module:** Sidebar (`frontend/devtrack-web/components/sidebar.tsx`)
  - **Detail:** Sidebar fetches `getApplications()` independently of Dashboard/Applications/Calendar pages, and the mobile drawer mounts a second `SidebarContent` instance triggering another fetch.
  - **Action:** Share applications state via context/hook or only fetch once at layout level.

---

## Tech Debt & Pending Ops (`DEBT` — 8)

- [x] **19. Apply `AddUniqueConstraints` migration** *(node: `AppDbContext & Migrations`)*
  - **Module:** `backend/DevTrack.Infrastructure/Migrations/20270101041610_AddUniqueConstraints.cs`
  - **Detail:** Applied to `DevTrack_2` (`fragrant-river-64348590`, branch `production`, DB `neondb`) alongside all 6 earlier migrations.

- [x] **20. Apply `AddUniqueConstraints` migration** *(node: `PostgreSQL Database`)*
  - **Module:** PostgreSQL DB (`DevTrack_2`)
  - **Detail:** Verified live unique indexes: `IX_Users_Email`, `IX_SavedJobs_UserId_JobId`, `IX_Applications_UserId_JobId`, `IX_UserProfiles_UserId`.

- [ ] **21. Monolithic 1,216-line `jobs/page.tsx`**
  - **Module:** `frontend/devtrack-web/app/(app)/jobs/page.tsx`
  - **Detail:** Combines search, filters, saved searches, bulk actions, profile modal, and resume upload/download/parse in one client component.
  - **Action:** Split into focused sub-components/hooks (e.g. `JobCard`, `SavedSearchesBar`, `ProfileResumeModal`).

- [ ] **22. `ApiResponse<T>` duplicated in 6 frontend services**
  - **Module:** `frontend/devtrack-web/services/*.ts`
  - **Detail:** Every service file re-declares `type ApiResponse<T>` instead of importing a single exported type.
  - **Action:** Export `ApiResponse<T>` from `utils/apiClient.ts` and import it everywhere.

- [ ] **23. `profileService.ts` not persisted to backend database**
  - **Module:** `frontend/devtrack-web/services/profileService.ts`
  - **Detail:** Only the uploaded resume binary is saved in PostgreSQL; profile text fields live strictly in browser `localStorage`.
  - **Action:** Add profile columns/endpoints on the backend if cross-device sync is desired.

- [ ] **24. `GetUserId()` duplicated across 5 controllers**
  - **Module:** `Jobs`, `Applications`, `SavedSearches`, `Profile`, and `Notifications` controllers
  - **Detail:** Each authorized controller copy-pastes the same `ClaimTypes.NameIdentifier` extraction method.
  - **Action:** Move `protected Guid GetUserId()` into `ApiControllerBase.cs`.

- [ ] **25. `MD5.HashData` used for deterministic job GUIDs**
  - **Module:** `backend/DevTrack.Infrastructure/Services/Jobs/RemoteJobsApiProvider.cs`
  - **Detail:** Non-cryptographic ID hashing, but `MD5` often triggers SAST/security-scanner warnings.
  - **Action:** Leave as-is if preserving existing deterministic `Job.Id` rows matters, or migrate carefully to SHA-256 truncated to 16 bytes (would change newly generated job IDs).

- [ ] **26. Zero automated frontend tests**
  - **Module:** `frontend/devtrack-web/` & `.github/workflows/build.yml`
  - **Detail:** Backend has 14 xUnit test classes (100/100 passing); frontend CI only runs `lint`, `tsc --noEmit`, and `build`.
  - **Action:** Add Vitest/React Testing Library (e.g., for `utils/auth.ts`, `apiClient.ts`, login redirect validation) or Playwright smoke tests.
