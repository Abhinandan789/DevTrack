# DevTrack — Bug Fixes Log (Bugs #1–#10)

Summary of bugs #1–#10 audited and fixed in the DevTrack repository, including exact issues, rationale, verification results, and diffs.

> **Verification:** `dotnet test backend/DevTrack.sln --no-restore --verbosity minimal` (**100/100 passed**) and `tsc --noEmit -p frontend/devtrack-web/tsconfig.json` (**0 errors**).
>
> **Status Overview:** #1, #2, #3, #4.1, #5, #6, #7, #8 (applied to `DevTrack_2`), #9 (Option A), and #10 (Option B) are complete. **#4.2–#4.4** are still pending.

---

## Bug #1 — Adzuna Config Key Mismatch (`AdzunaApi:Country` vs `Adzuna:Country`)
- **Status:** Fixed
- **Issue:** `backend/DevTrack.API/appsettings.json` placed `"Country": "gb"` inside `"AdzunaApi"`, while `AdzunaApiProvider.cs` reads `configuration["Adzuna:Country"]`. Any change to `Country` in `appsettings.json` was silently ignored and fell back to `"gb"`.
- **Fix & Why:** Moved `"Country": "gb"` into a new `"Adzuna"` section in `appsettings.json`. `"AdzunaApi"` is only for HTTP client settings (`BaseUrl`, `TimeoutSeconds`) read in `DependencyInjection.cs`, while provider credentials/market code consistently use `"Adzuna"` across `AdzunaApiProvider.cs`, `docker-compose.yml`, `docs/DEVELOPMENT.md`, and `AdzunaApiProviderTests.cs`.

```diff
diff --git a/backend/DevTrack.API/appsettings.json b/backend/DevTrack.API/appsettings.json
--- a/backend/DevTrack.API/appsettings.json
+++ b/backend/DevTrack.API/appsettings.json
@@ -28,7 +28,9 @@
   },
   "AdzunaApi": {
     "BaseUrl": "https://api.adzuna.com/",
-    "TimeoutSeconds": 15,
+    "TimeoutSeconds": 15
+  },
+  "Adzuna": {
     "Country": "gb"
   },
```

*(Note: `appsettings.json` also contains a pre-existing unstaged `"ContextDev"` block not touched by this fix.)*

---

## Bug #2 — Wrong HTTP Status Codes (`400` instead of `401` / `403` / `404`)
- **Status:** Fixed
- **Issue:** `ApiControllerBase` lacked `401`/`403` helpers. `AuthController.Login` returned `400 Bad Request` on invalid credentials (`InvalidOperationException`), and `ApplicationsController` returned `400` for ownership failures (`UnauthorizedAccessException`) and missing applications (`InvalidOperationException` thrown by `ApplicationService.GetApplicationAsync`/`UpdateStatusAsync`/`DeleteApplicationAsync`).
- **Fix & Why:** Added `UnauthorizedResponse` (`401`) and `ForbiddenResponse` (`403`) to `ApiControllerBase` matching the `ApiResponse<T>` envelope, mapped `AuthController.Login` `InvalidOperationException` to `401`, mapped all 5 `UnauthorizedAccessException` handlers in `ApplicationsController` to `403`, and mapped `InvalidOperationException` in `GetApplication`, `UpdateApplication`, and `DeleteApplication` to `404` (`ApplyAsync` keeps `400` for duplicate application).

```diff
diff --git a/backend/DevTrack.API/Common/ApiControllerBase.cs b/backend/DevTrack.API/Common/ApiControllerBase.cs
index a0b3fdd..813e3ed 100644
--- a/backend/DevTrack.API/Common/ApiControllerBase.cs
+++ b/backend/DevTrack.API/Common/ApiControllerBase.cs
@@ -41,6 +41,16 @@ public abstract class ApiControllerBase : ControllerBase
         return NotFound(ApiResponse<object?>.CreateFailure(message));
     }
 
+    protected IActionResult UnauthorizedResponse(string message)
+    {
+        return StatusCode(StatusCodes.Status401Unauthorized, ApiResponse<object?>.CreateFailure(message));
+    }
+
+    protected IActionResult ForbiddenResponse(string message)
+    {
+        return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.CreateFailure(message));
+    }
+
     protected IActionResult ErrorResponse(Exception exception)
     {
         var errors = _environment.IsDevelopment() ? exception.Message : null;
diff --git a/backend/DevTrack.API/Controllers/Applications/ApplicationsController.cs b/backend/DevTrack.API/Controllers/Applications/ApplicationsController.cs
index 1d850a5..dbb09e4 100644
--- a/backend/DevTrack.API/Controllers/Applications/ApplicationsController.cs
+++ b/backend/DevTrack.API/Controllers/Applications/ApplicationsController.cs
@@ -60,7 +60,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (UnauthorizedAccessException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return ForbiddenResponse(ex.Message);
         }
         catch (Exception ex)
         {
@@ -84,7 +84,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (InvalidOperationException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return NotFoundResponse(ex.Message);
         }
         catch (KeyNotFoundException ex)
         {
@@ -92,7 +92,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (UnauthorizedAccessException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return ForbiddenResponse(ex.Message);
         }
         catch (Exception ex)
         {
@@ -124,7 +124,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (UnauthorizedAccessException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return ForbiddenResponse(ex.Message);
         }
         catch (Exception ex)
         {
@@ -153,7 +153,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (InvalidOperationException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return NotFoundResponse(ex.Message);
         }
         catch (KeyNotFoundException ex)
         {
@@ -161,7 +161,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (UnauthorizedAccessException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return ForbiddenResponse(ex.Message);
         }
         catch (Exception ex)
         {
@@ -185,7 +185,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (InvalidOperationException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return NotFoundResponse(ex.Message);
         }
         catch (KeyNotFoundException ex)
         {
@@ -193,7 +193,7 @@ public class ApplicationsController : ApiControllerBase
         }
         catch (UnauthorizedAccessException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return ForbiddenResponse(ex.Message);
         }
         catch (Exception ex)
         {
diff --git a/backend/DevTrack.API/Controllers/Auth/AuthController.cs b/backend/DevTrack.API/Controllers/Auth/AuthController.cs
index ff3cc7b..8a61522 100644
--- a/backend/DevTrack.API/Controllers/Auth/AuthController.cs
+++ b/backend/DevTrack.API/Controllers/Auth/AuthController.cs
@@ -67,7 +67,7 @@ public class AuthController : ApiControllerBase
         }
         catch (InvalidOperationException ex)
         {
-            return BadRequestResponse(ex.Message);
+            return UnauthorizedResponse(ex.Message);
         }
         catch (Exception ex)
         {
```

---

## Bug #3 — Structured Logging Bug in `ResendEmailService`
- **Status:** Fixed
- **Issue:** `ResendEmailService.cs` used `{(int)StatusCode}` inside an `ILogger` message template. Because it is not C# string interpolation, `ILogger` treated `(int)StatusCode` as a literal property name and logged the enum value instead of the numeric HTTP status code.
- **Fix & Why:** Changed the placeholder to `{StatusCode}` and cast `(int)response.StatusCode` as the parameter argument so structured logging records the numeric code cleanly.

```diff
diff --git a/backend/DevTrack.Infrastructure/Services/Email/ResendEmailService.cs b/backend/DevTrack.Infrastructure/Services/Email/ResendEmailService.cs
index 24b68b0..00a31f3 100644
--- a/backend/DevTrack.Infrastructure/Services/Email/ResendEmailService.cs
+++ b/backend/DevTrack.Infrastructure/Services/Email/ResendEmailService.cs
@@ -83,8 +83,8 @@ public class ResendEmailService : IEmailService
             if (!response.IsSuccessStatusCode)
             {
                 var detail = await response.Content.ReadAsStringAsync(cancellationToken);
-                _logger.LogError("Resend API rejected email to '{To}' with status {(int)StatusCode}: {Detail}",
-                    to, response.StatusCode, detail);
+                _logger.LogError("Resend API rejected email to '{To}' with status {StatusCode}: {Detail}",
+                    to, (int)response.StatusCode, detail);
                 return false;
             }
```

---

## Bug #4 — UI Bugs (4 Items)

### #4.1 — Navbar Search Bar Was a Static `<div>`
- **Status:** Fixed
- **Issue:** `components/navbar.tsx` rendered `"Search jobs, companies, activity"` inside a non-interactive `<div>`, and `app/(app)/jobs/page.tsx` did not read `?keyword=` from the URL on load.
- **Fix & Why:** Replaced the `<div>` with a controlled `<form>`/`<input type="search">` that navigates to `/jobs?keyword=...`, and read `window.location.search` in `JobsPage`'s initial `useEffect` (avoiding Next.js `useSearchParams()` Suspense boundary requirements).

```diff
diff --git a/frontend/devtrack-web/components/navbar.tsx b/frontend/devtrack-web/components/navbar.tsx
index cc7e234..9ff702a 100644
--- a/frontend/devtrack-web/components/navbar.tsx
+++ b/frontend/devtrack-web/components/navbar.tsx
@@ -2,7 +2,7 @@
 
 import { useEffect, useMemo, useState } from "react";
 import { createPortal } from "react-dom";
-import { usePathname } from "next/navigation";
+import { usePathname, useRouter } from "next/navigation";
 
 import { useAuth } from "@/hooks/useAuth";
 
@@ -149,11 +149,19 @@ function ProfileModal({
 
 export function Navbar({ onMenuToggle }: NavbarProps) {
   const [isProfileOpen, setIsProfileOpen] = useState(false);
+  const [searchQuery, setSearchQuery] = useState("");
   const { getUser, logout } = useAuth();
   const pathname = usePathname();
+  const router = useRouter();
   const title = titles[pathname] ?? "DevTrack";
   const user = getUser();
 
+  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
+    event.preventDefault();
+    const trimmed = searchQuery.trim();
+    router.push(trimmed ? `/jobs?keyword=${encodeURIComponent(trimmed)}` : "/jobs");
+  }
+
   return (
     <>
       <header className="relative z-30 overflow-visible rounded-[22px] border border-white/70 bg-white/85 px-3.5 py-3 shadow-md shadow-slate-200/70 backdrop-blur sm:px-4">
@@ -183,10 +191,20 @@ export function Navbar({ onMenuToggle }: NavbarProps) {
           </div>
 
           <div className="hidden min-w-[220px] flex-1 items-center justify-center lg:flex">
-            <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-sm text-slate-400">
-              <span className="text-slate-300">O</span>
-              <span>Search jobs, companies, activity</span>
-            </div>
+            <form
+              onSubmit={handleSearchSubmit}
+              className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-sm text-slate-600 focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-100"
+            >
+              <span className="text-slate-300" aria-hidden="true">O</span>
+              <input
+                type="search"
+                value={searchQuery}
+                onChange={(event) => setSearchQuery(event.target.value)}
+                placeholder="Search jobs, companies..."
+                aria-label="Search jobs"
+                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
+              />
+            </form>
           </div>
 
           <button
diff --git a/frontend/devtrack-web/app/(app)/jobs/page.tsx b/frontend/devtrack-web/app/(app)/jobs/page.tsx
index 78ae188..070ddf0 100644
--- a/frontend/devtrack-web/app/(app)/jobs/page.tsx
+++ b/frontend/devtrack-web/app/(app)/jobs/page.tsx
@@ -189,7 +189,15 @@ export default function JobsPage() {
   }
 
   useEffect(() => {
-    void loadJobs(defaultKeyword, techOnly, {
+    const initialKeyword =
+      new URLSearchParams(window.location.search).get("keyword")?.trim() ||
+      defaultKeyword;
+
+    if (initialKeyword) {
+      setKeyword(initialKeyword);
+    }
+
+    void loadJobs(initialKeyword, techOnly, {
       isInitialLoad: true,
       includeMeta: true,
     });
```

### #4.2–#4.4 — Pending
- **#4.2** `ProfileModal` shows `new Date()` instead of the real account `CreatedAt` date — **Pending**
- **#4.3** `Sidebar` fetches `/applications` redundantly (duplicate requests across pages/mobile drawer) — **Pending**
- **#4.4** `RecentActivity` reuses `appliedAt` as the timestamp for status updates (requires `UpdatedAt` on backend) — **Pending**

---

## Bug #5 — Root `.gitignore` Missing `.env` / `node_modules/` / `.next/`
- **Status:** Fixed (untracking step left to user)
- **Issue:** Root `.gitignore` did not ignore `.env`, `.env.*`, `node_modules/`, or `.next/`. `git ls-files` also confirmed **`backend/DevTrack.API/.env` is currently tracked in git**.
- **Fix & Why:** Added `.env`, `.env.*`, `!.env.example`, `node_modules/`, and `.next/` to root `.gitignore` so secrets and frontend artifacts are ignored while keeping `.env.example` tracked. Did **not** run `git rm --cached` automatically — run:
  ```powershell
  git rm --cached backend/DevTrack.API/.env
  ```

```diff
diff --git a/.gitignore b/.gitignore
index acd308b..47fbcfa 100644
--- a/.gitignore
+++ b/.gitignore
@@ -24,3 +24,12 @@ Thumbs.db
 
 # API test artifacts
 api-test-results*.json
+
+# Environment files
+.env
+.env.*
+!.env.example
+
+# Frontend / Node build artifacts
+node_modules/
+.next/
```

---

## Bug #6 — Open Redirect on Login (`?redirect=`)
- **Status:** Fixed
- **Issue:** `app/(auth)/login/page.tsx` passed the raw `?redirect=` query param straight to `router.push(...)`, allowing off-site redirects such as `?redirect=https://evil.com`, `//evil.com`, or `/\evil.com`.
- **Fix & Why:** Added a `safeRedirect` check ensuring `redirectTarget` starts with `/` and does not start with `//` or `/\`, falling back to `"/dashboard"` otherwise.

```diff
diff --git a/frontend/devtrack-web/app/(auth)/login/page.tsx b/frontend/devtrack-web/app/(auth)/login/page.tsx
index b33a584..7b4d55a 100644
--- a/frontend/devtrack-web/app/(auth)/login/page.tsx
+++ b/frontend/devtrack-web/app/(auth)/login/page.tsx
@@ -29,6 +29,13 @@ export default function LoginPage() {
         typeof window !== "undefined"
           ? new URLSearchParams(window.location.search).get("redirect")
           : null;
+      const safeRedirect =
+        redirectTarget &&
+        redirectTarget.startsWith("/") &&
+        !redirectTarget.startsWith("//") &&
+        !redirectTarget.startsWith("/\\")
+          ? redirectTarget
+          : "/dashboard";
 
       window.localStorage.setItem("token", response.token);
       showToast({
@@ -36,7 +43,7 @@ export default function LoginPage() {
         description: "Welcome back to DevTrack.",
         variant: "success",
       });
-      router.push(redirectTarget || "/dashboard");
+      router.push(safeRedirect);
     } catch (submitError) {
       const nextError =
         submitError instanceof Error
```

---

## Bug #7 — HTML Injection in `ReminderService` Email Digest
- **Status:** Fixed
- **Issue:** `ReminderService.BuildDigest()` escaped `Company` and `Title` with `Escape(...)` (`WebUtility.HtmlEncode`), but interpolated `name` raw into `$"<p>Hi {name},</p>"`, allowing HTML/JS injection via a crafted user name.
- **Fix & Why:** Wrapped `name` with `Escape(name)` so all user-supplied values in the HTML email body are properly HTML-encoded.

```diff
diff --git a/backend/DevTrack.Application/Services/Reminders/ReminderService.cs b/backend/DevTrack.Application/Services/Reminders/ReminderService.cs
index a4e734c..354629f 100644
--- a/backend/DevTrack.Application/Services/Reminders/ReminderService.cs
+++ b/backend/DevTrack.Application/Services/Reminders/ReminderService.cs
@@ -107,7 +107,7 @@ public class ReminderService : IReminderService
 
         var sections = new List<string>
         {
-            $"<p>Hi {name},</p>"
+            $"<p>Hi {Escape(name)},</p>"
         };
 
         if (interviews.Count > 0)
```

---

## Bug #8 — Missing Database Unique Constraints
- **Status:** Fixed & **applied to `DevTrack_2`** (`fragrant-river-64348590`, branch `production`, DB `neondb`)
- **Issue:** Only `UserProfiles.UserId` had a DB-level unique index. `Users.Email`, `SavedJobs.(UserId, JobId)`, and `Applications.(UserId, JobId)` relied solely on app-level checks, allowing race-condition duplicates.
- **Fix & Why:** Added `HasIndex(...).IsUnique()` in `AppDbContext.OnModelCreating` and generated migration `20270101041610_AddUniqueConstraints` (which also drops the now-redundant single-column `IX_SavedJobs_UserId` and `IX_Applications_UserId` indexes since `UserId` is the leading column of each composite unique index). Check for duplicate rows before applying.

```diff
diff --git a/backend/DevTrack.Infrastructure/Data/AppDbContext.cs b/backend/DevTrack.Infrastructure/Data/AppDbContext.cs
index 9e644ea..12aab30 100644
--- a/backend/DevTrack.Infrastructure/Data/AppDbContext.cs
+++ b/backend/DevTrack.Infrastructure/Data/AppDbContext.cs
@@ -28,6 +28,7 @@ public class AppDbContext : DbContext
         {
             entity.HasKey(x => x.Id);
             entity.Property(x => x.Email).IsRequired();
+            entity.HasIndex(x => x.Email).IsUnique();
             entity.Property(x => x.PasswordHash).IsRequired();
             entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
         });
@@ -48,6 +49,7 @@ public class AppDbContext : DbContext
         {
             entity.HasKey(x => x.Id);
             entity.Property(x => x.SavedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
+            entity.HasIndex(x => new { x.UserId, x.JobId }).IsUnique();
 
             entity.HasOne(x => x.User)
                 .WithMany(x => x.SavedJobs)
@@ -92,6 +94,7 @@ public class AppDbContext : DbContext
             entity.HasKey(x => x.Id);
             entity.Property(x => x.Status).HasConversion<string>().IsRequired();
             entity.Property(x => x.AppliedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
+            entity.HasIndex(x => new { x.UserId, x.JobId }).IsUnique();
 
             entity.HasOne(x => x.User)
                 .WithMany(x => x.Applications)
```

Generated migration: `backend/DevTrack.Infrastructure/Migrations/20270101041610_AddUniqueConstraints.cs` (plus `.Designer.cs` and updated `AppDbContextModelSnapshot.cs`):
- `Up()`: drops `IX_SavedJobs_UserId` & `IX_Applications_UserId`; creates unique `IX_Users_Email`, `IX_SavedJobs_UserId_JobId`, `IX_Applications_UserId_JobId`.
- `Down()`: drops the 3 unique indexes and restores `IX_SavedJobs_UserId` & `IX_Applications_UserId`.

---

## Bug #9 — Client-Side JWT `exp` Not Checked (Option A)
- **Status:** Fixed (Option A selected)
- **Issue:** `utils/auth.ts`, `protected-layout.tsx`, and `useAuth.ts` only checked whether a JWT string existed in `localStorage`, never validating its `exp` claim. Expired tokens were trusted client-side until an API call returned `401`.
- **Fix & Why:** Chose **Option A** (`localStorage` + client-side `exp` validation) over `HttpOnly` cookies to avoid cross-origin CORS/cookie/CSRF complexity while frontend and API run on separate origins. Added `decodeJwtPayload()` and `isTokenExpired()`, checked `exp` in `getUserFromToken()`, `ProtectedLayout` (clearing expired tokens before redirecting), and `useAuth().isAuthenticated()`, and documented the future `HttpOnly` cookie upgrade path in a comment.

```diff
diff --git a/frontend/devtrack-web/components/protected-layout.tsx b/frontend/devtrack-web/components/protected-layout.tsx
index e986acb..e038ddc 100644
--- a/frontend/devtrack-web/components/protected-layout.tsx
+++ b/frontend/devtrack-web/components/protected-layout.tsx
@@ -3,6 +3,8 @@
 import { usePathname, useRouter } from "next/navigation";
 import { useEffect, useState } from "react";
 
+import { isTokenExpired } from "@/utils/auth";
+
 type ProtectedLayoutProps = {
   children: React.ReactNode;
 };
@@ -15,7 +17,8 @@ export function ProtectedLayout({ children }: ProtectedLayoutProps) {
   useEffect(() => {
     const token = window.localStorage.getItem("token");
 
-    if (!token) {
+    if (!token || isTokenExpired(token)) {
+      window.localStorage.removeItem("token");
       router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
       return;
     }
diff --git a/frontend/devtrack-web/hooks/useAuth.ts b/frontend/devtrack-web/hooks/useAuth.ts
index fbcd6b8..a7ed5a9 100644
--- a/frontend/devtrack-web/hooks/useAuth.ts
+++ b/frontend/devtrack-web/hooks/useAuth.ts
@@ -2,7 +2,7 @@
 
 import { useRouter } from "next/navigation";
 
-import { getUserFromToken } from "@/utils/auth";
+import { getUserFromToken, isTokenExpired } from "@/utils/auth";
 
 export function useAuth() {
   const router = useRouter();
@@ -16,7 +16,8 @@ export function useAuth() {
   }
 
   function isAuthenticated() {
-    return Boolean(getToken());
+    const token = getToken();
+    return Boolean(token && !isTokenExpired(token));
   }
 
   function getUser() {
diff --git a/frontend/devtrack-web/utils/auth.ts b/frontend/devtrack-web/utils/auth.ts
index 615b6db..2dfe613 100644
--- a/frontend/devtrack-web/utils/auth.ts
+++ b/frontend/devtrack-web/utils/auth.ts
@@ -1,4 +1,5 @@
 type JwtPayload = {
+  exp?: number;
   email?: string;
   name?: string;
   unique_name?: string;
@@ -19,7 +20,9 @@ function decodeBase64Url(value: string) {
   return atob(padded);
 }
 
-export function getUserFromToken(token: string | null) {
+// Future hardening: move JWTs from localStorage to HttpOnly/Secure/SameSite
+// cookies once frontend and API share an origin or sit behind a proxy.
+function decodeJwtPayload(token: string | null): JwtPayload | null {
   if (!token) {
     return null;
   }
@@ -30,35 +33,56 @@ export function getUserFromToken(token: string | null) {
       return null;
     }
 
-    const payload = JSON.parse(decodeBase64Url(payloadPart)) as JwtPayload;
-    const email =
-      payload.email ??
-      payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"] ??
-      "";
-    const name =
-      payload.name ??
-      payload.unique_name ??
-      payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ??
-      email;
+    return JSON.parse(decodeBase64Url(payloadPart)) as JwtPayload;
+  } catch {
+    return null;
+  }
+}
 
-    const display = name || email;
-    if (!display) {
-      return null;
-    }
+export function isTokenExpired(token: string | null): boolean {
+  const payload = decodeJwtPayload(token);
+  if (!payload) {
+    return true;
+  }
 
-    const initials = display
-      .split(/[\s@._-]+/)
-      .filter(Boolean)
-      .slice(0, 2)
-      .map((part) => part.charAt(0).toUpperCase())
-      .join("");
+  if (typeof payload.exp !== "number") {
+    return true;
+  }
 
-    return {
-      name: display,
-      email,
-      initials: initials || "D",
-    } satisfies AuthUser;
-  } catch {
+  return payload.exp * 1000 <= Date.now();
+}
+
+export function getUserFromToken(token: string | null) {
+  const payload = decodeJwtPayload(token);
+  if (!payload || (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now())) {
     return null;
   }
+
+  const email =
+    payload.email ??
+    payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"] ??
+    "";
+  const name =
+    payload.name ??
+    payload.unique_name ??
+    payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ??
+    email;
+
+  const display = name || email;
+  if (!display) {
+    return null;
+  }
+
+  const initials = display
+    .split(/[\s@._-]+/)
+    .filter(Boolean)
+    .slice(0, 2)
+    .map((part) => part.charAt(0).toUpperCase())
+    .join("");
+
+  return {
+    name: display,
+    email,
+    initials: initials || "D",
+  } satisfies AuthUser;
 }
```

---

## Bug #10 — Unused Hourly Job Sync Infrastructure (Option B)
- **Status:** Fixed (Option B selected)
- **Issue:** `JobSyncWorker` called `JobSyncService` every 60 minutes to upsert/prune the PostgreSQL `Jobs` table, but `JobsService.SearchJobsAsync` never read from `Jobs` — it always queried live providers. On Neon free tier this woke the DB every hour to write unread rows.
- **Fix & Why:** Removed `JobSyncWorker`, `JobSyncService`, `IJobSyncService`, `IsBackgroundSync`, and the `JobSync` config/env/doc entries while keeping the `Jobs` table itself (required FK parent for `SavedJobs` and `Applications`).

**Deleted files:**
- `backend/DevTrack.API/Workers/JobSyncWorker.cs`
- `backend/DevTrack.Infrastructure/Services/Jobs/JobSyncService.cs`
- `backend/DevTrack.Application/Interfaces/IJobSyncService.cs`

**Modified file diffs:**

```diff
diff --git a/backend/DevTrack.API/Program.cs b/backend/DevTrack.API/Program.cs
index 8e51882..813004e 100644
--- a/backend/DevTrack.API/Program.cs
+++ b/backend/DevTrack.API/Program.cs
@@ -106,8 +106,7 @@ builder.Services.AddRateLimiter(options =>
 builder.Services.AddApplication();
 builder.Services.AddInfrastructure(builder.Configuration);
 
-// Background workers: cache job listings and send email reminders periodically.
-builder.Services.AddHostedService<DevTrack.API.Workers.JobSyncWorker>();
+// Background worker: send email reminders periodically.
 builder.Services.AddHostedService<DevTrack.API.Workers.ReminderWorker>();
 
 builder.Services.AddSwaggerGen(options =>
diff --git a/backend/DevTrack.API/appsettings.json b/backend/DevTrack.API/appsettings.json
--- a/backend/DevTrack.API/appsettings.json
+++ b/backend/DevTrack.API/appsettings.json
-  "JobSync": {
-    "IntervalMinutes": 60
-  },
diff --git a/backend/DevTrack.Application/DTOs/Jobs/JobSearchRequest.cs b/backend/DevTrack.Application/DTOs/Jobs/JobSearchRequest.cs
index 50fd404..d8fa170 100644
--- a/backend/DevTrack.Application/DTOs/Jobs/JobSearchRequest.cs
+++ b/backend/DevTrack.Application/DTOs/Jobs/JobSearchRequest.cs
@@ -14,10 +14,4 @@ public class JobSearchRequest
 
     /// <summary>When true, only engineering/tech roles are returned.</summary>
     public bool TechOnly { get; set; }
-
-    /// <summary>
-    /// Internal flag set by the background sync worker. Providers that consume
-    /// scarce API quota (e.g. Adzuna's monthly free tier) skip the call.
-    /// </summary>
-    public bool IsBackgroundSync { get; set; }
 }
diff --git a/backend/DevTrack.Infrastructure/DependencyInjection.cs b/backend/DevTrack.Infrastructure/DependencyInjection.cs
--- a/backend/DevTrack.Infrastructure/DependencyInjection.cs
+++ b/backend/DevTrack.Infrastructure/DependencyInjection.cs
@@ -57,7 +57,6 @@ public static class DependencyInjection
             client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
         });
         services.AddScoped<IJobProvider, CompositeJobProvider>();
-        services.AddScoped<IJobSyncService, JobSyncService>();
 
         services.AddScoped<IUserRepository, UserRepository>();
diff --git a/backend/DevTrack.Infrastructure/Services/Jobs/AdzunaApiProvider.cs b/backend/DevTrack.Infrastructure/Services/Jobs/AdzunaApiProvider.cs
index 88681fe..3416cb4 100644
--- a/backend/DevTrack.Infrastructure/Services/Jobs/AdzunaApiProvider.cs
+++ b/backend/DevTrack.Infrastructure/Services/Jobs/AdzunaApiProvider.cs
@@ -41,13 +41,6 @@ public class AdzunaApiProvider : IJobProvider
             return [];
         }
 
-        // Adzuna's free tier is a monthly request budget; never spend it on
-        // background cache refreshes where the live sources are sufficient.
-        if (jobsearch.IsBackgroundSync)
-        {
-            return [];
-        }
-
         var normalizedKeyword = (jobsearch.Keyword ?? string.Empty).Trim();
         var keyword = Uri.EscapeDataString(normalizedKeyword);
         var query = $"v1/api/jobs/{_country}/search/1?app_id={_appId}&app_key={_appKey}&results_per_page=50&content-type=application/json";
diff --git a/backend/DevTrack.Tests/AdzunaApiProviderTests.cs b/backend/DevTrack.Tests/AdzunaApiProviderTests.cs
index 17f7642..65cde8e 100644
--- a/backend/DevTrack.Tests/AdzunaApiProviderTests.cs
+++ b/backend/DevTrack.Tests/AdzunaApiProviderTests.cs
@@ -76,20 +76,6 @@ public class AdzunaApiProviderTests
         Assert.Empty(results);
     }
 
-    [Fact]
-    public async Task SearchJobsAsync_BackgroundSync_ReturnsEmptyToPreserveQuota()
-    {
-        var provider = BuildProvider();
-        var results = await provider.SearchJobsAsync(new JobSearchRequest
-        {
-            Keyword = "",
-            Page = "1",
-            IsBackgroundSync = true
-        });
-
-        Assert.Empty(results);
-    }
-
     [Fact]
     public async Task SearchJobsAsync_ApiFailure_Throws()
     {
diff --git a/docker-compose.yml b/docker-compose.yml
--- a/docker-compose.yml
+++ b/docker-compose.yml
@@ -27,7 +27,6 @@ services:
       RESEND_API_KEY: ${RESEND_API_KEY:-}
       Adzuna__AppId: ${ADZUNA_APP_ID:-}
       Adzuna__AppKey: ${ADZUNA_APP_KEY:-}
-      JobSync__IntervalMinutes: ${JOB_SYNC_INTERVAL_MINUTES:-60}
       Reminders__IntervalMinutes: ${REMINDERS_INTERVAL_MINUTES:-60}
diff --git a/.env.example b/.env.example
--- a/.env.example
+++ b/.env.example
-# How often background workers run, in minutes.
-JOB_SYNC_INTERVAL_MINUTES=60
+# How often the reminder worker runs, in minutes.
 REMINDERS_INTERVAL_MINUTES=60
diff --git a/docs/DEVELOPMENT.md b/docs/DEVELOPMENT.md
index d874542..c458f10 100644
--- a/docs/DEVELOPMENT.md
+++ b/docs/DEVELOPMENT.md
@@ -29,7 +29,6 @@ frontend/devtrack-web/   Next.js 14 (App Router) + TypeScript + Tailwind
 | `ASPNETCORE_ENVIRONMENT` | No | `Development` loads `appsettings.Development.json` (includes a dev-only JWT key). Defaults to `Production`. |
 | `Adzuna__AppId`, `Adzuna__AppKey` | No | Free Adzuna API key for the extra Adzuna job source. Missing keys are handled gracefully — Adzuna results are simply skipped. |
 | `Adzuna__Country` | No | Adzuna market code, defaults to `gb`. |
-| `JobSync__IntervalMinutes` | No | How often the background worker re-caches jobs, defaults to `60`. |
 | `RESEND_API_KEY` (or `Resend__ApiKey`) | No | Resend API key for email reminders. Missing keys are handled gracefully — reminders are skipped. |
 | `Resend__FromEmail` | No | Sender address, defaults to `DevTrack <onboarding@resend.dev>`. |
 | `Reminders__IntervalMinutes` | No | How often the reminder worker checks for emails, defaults to `60`. |
```

---

## Side Notes (Unrelated Pre-Existing Repo Issues Spotted)
- `backend/DevTrack.API/.env` is currently tracked in git — run `git rm --cached backend/DevTrack.API/.env` to untrack it.
- `.env.example` has a pre-existing non-placeholder `CONTEXT_DEV_API_KEY` value in the working tree (unrelated to these fixes; value omitted here). Replace it with an empty string before committing and rotate if live.
