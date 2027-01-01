<div align="center">

# DevTrack.

**Discover remote tech roles, triage listings in split view, manage your Kanban pipeline, and schedule timezone-safe interviews — all in one calm workspace.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-dev--track--seven.vercel.app-FF4F17?style=for-the-badge)](https://dev-track-seven.vercel.app)
[![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![Next.js 14](https://img.shields.io/badge/Next.js-14-111111?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-00E594?style=for-the-badge&logo=postgresql&logoColor=052e1e)](https://neon.tech/)
[![Tests](https://img.shields.io/badge/Tests-149%20passing-1FA836?style=for-the-badge)](#testing)

<br />

<img src="docs/screenshots/dashboard-light.png" alt="DevTrack Overview Dashboard in Light mode" width="100%" />

</div>

---

## Why DevTrack?

Job searches usually sprawl across five browser tabs, a spreadsheet, and forgotten calendar invites. **DevTrack** brings the entire loop into one full-stack workspace built with **ASP.NET Core 8 (Clean Architecture)** and **Next.js 14 (App Router, TypeScript, Tailwind CSS v4)**:

- **4-Source Job Aggregation** — Live remote listings from **Arbeitnow**, **Remote OK**, **Remotive**, and optional **Adzuna**, de-duplicated and filtered with a precision `Tech only` toggle.
- **Split-Pane Job Triage** — Scan a scrollable queue beside a live reading pane, bulk-save or bulk-apply, and keep saved searches synced to the URL.
- **Table + Kanban Pipeline** — Switch smoothly between a multi-column **Table + 380px Detail Drawer** and a drag-and-drop **Kanban Board** (`Applied` → `Interview` → `Offer` / `Rejected`).
- **Timezone-Safe Interview Calendar** — Date-only `All day` interviews with one-click RFC 5545 `VALUE=DATE` `.ics` export so events never shift across timezones.
- **Quick-Apply Profile & Resume Parsing** — Upload a PDF/DOC/DOCX/TXT resume once, auto-fill profile details, download it back anytime, and attach cover notes to applications and follow-up emails.
- **Dual Editorial Themes + `⌘K` Command Palette** — Crisp white Light mode (default) and a concrete-silver / vinyl-black / acid-green Studio alternate theme, with `Bricolage Grotesque` + `Inter` typography and a mobile 5-tab bottom navigation bar.
- **Security-First Auth** — `HttpOnly` cookie JWT authentication (with automatic cross-site `SameSite=None; Secure` handling in production), fail-closed production CORS validation, and rate-limited auth endpoints.

---

## Feature Tour & Screenshots

### Dual Theme System

Switch instantly between the bright **Light** editorial theme (default) and the **Studio** concrete-silver / vinyl-black / acid-green theme via the navbar toggle, sidebar footer, profile modal, or `⌘K` command palette.

| Light Theme (Default) | Studio Theme (Alternate) |
| :---: | :---: |
| ![DevTrack Light Theme](docs/screenshots/dashboard-light.png) | ![DevTrack Studio Theme](docs/screenshots/dashboard-studio.png) |

---

### Split-Pane Job Discovery

Search live roles from **Arbeitnow**, **Remote OK**, **Remotive**, and optional **Adzuna** without bouncing between tabs. Filter chips, `Tech only`, and saved searches (including `techOnly=false`) stay synced in the URL and work seamlessly from both the sidebar and `⌘K` palette.

![DevTrack Split-Pane Job Triage](docs/screenshots/jobs-triage.png)

---

### Applications — Table, Detail Drawer & Kanban Board

Track every submitted application in your preferred view: click any row to open the docked **Detail Drawer** (stage selector chips, date-only interview picker, editable notes, 7-day follow-up nudge, resume download), or toggle to **Board** to drag roles across columns.

| Table + Docked Detail Drawer | Kanban Board (Drag & Drop) |
| :---: | :---: |
| ![DevTrack Applications Table with Detail Drawer](docs/screenshots/applications-table.png) | ![DevTrack Applications Kanban Board](docs/screenshots/applications-kanban.png) |

---

### Timezone-Safe Interview Calendar

Interviews automatically appear when an application moves to the **Interview** stage with a date. All dates are stored and exported as date-only `VALUE=DATE` `.ics` events so your schedule never drifts across timezones.

![DevTrack Interview Calendar](docs/screenshots/calendar.png)

---

### Saved Shortlist & Authentication

| Saved Shortlist | Sign In |
| :---: | :---: |
| ![DevTrack Saved Jobs Shortlist](docs/screenshots/saved-jobs.png) | ![DevTrack Login Screen](docs/screenshots/login.png) |

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript 5, Tailwind CSS v4, Vitest + jsdom |
| **Backend** | ASP.NET Core 8 Web API, Entity Framework Core 8, Npgsql, JwtBearer, Swashbuckle/Swagger |
| **Database** | PostgreSQL (configured for [Neon](https://neon.tech) serverless Postgres; local Docker override included) |
| **Email & Jobs** | Resend (optional reminder digests), Arbeitnow, Remote OK, Remotive, Adzuna (optional key) |
| **Testing & CI** | xUnit (116 backend tests), Vitest (33 frontend tests), ESLint, Roslyn analysis, GitHub Actions |
| **Deployment** | Vercel (Next.js frontend + `/api/v1` proxy rewrite), Render (Dockerized .NET 8 API), Docker Compose |

---

## Architecture

```text
DevTrack/
├── backend/
│   ├── DevTrack.Domain/            # Entities (User, UserProfile, Job, SavedJob, Application, SavedSearch) & enums
│   ├── DevTrack.Application/       # Services, DTOs, interfaces, TechJobFilter
│   ├── DevTrack.Infrastructure/    # EF Core DbContext & migrations, repositories, JWT, job providers, Resend, resume parser
│   ├── DevTrack.API/               # Controllers, HttpOnly cookie auth, CORS, rate limiting, ReminderWorker, Swagger
│   ├── DevTrack.Tests/             # 116 xUnit unit & integration tests
│   └── Dockerfile                  # .NET 8 multi-stage container image
├── frontend/
│   └── devtrack-web/
│       ├── app/(auth)/             # /login, /register
│       ├── app/(app)/              # /dashboard, /jobs, /saved, /applications, /calendar
│       ├── components/             # Sidebar, Navbar, CommandPalette, MobileBottomNav, ThemeProvider, UI primitives
│       ├── services/               # Typed API clients (auth, jobs, applications, profile, resume, searches, notifications)
│       ├── utils/                  # apiClient (credentials: include), auth display helpers, date-only & .ics helpers
│       ├── tests/                  # 33 Vitest unit tests
│       └── Dockerfile              # Next.js standalone container image
├── docs/
│   ├── DEVELOPMENT.md              # Local dev setup & provider configuration
│   ├── DEPLOYMENT.md               # Docker Compose, Neon, Render, and VPS deployment guide
│   └── screenshots/                # README screenshots
├── docker-compose.yml              # Production-style compose (external Postgres / Neon)
└── docker-compose.local.yml        # Local override (adds bundled Postgres container)
```

---

## Quick Start

### Option 1 — Full Local Stack with Docker Compose

Run the API, Next.js frontend, and a bundled PostgreSQL database in one command:

```bash
cp .env.example .env
# Edit .env and set at least JWT_SECRET_KEY (>= 32 chars) and ALLOWED_ORIGINS
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build -d
```

- **Frontend:** http://localhost:3000
- **API & Swagger:** http://localhost:5165/swagger
- **Health check:** http://localhost:5165/health

EF Core migrations run automatically on API startup.

---

### Option 2 — Run Locally Without Docker

#### Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20+](https://nodejs.org/)
- A PostgreSQL database (free tier on [Neon](https://neon.tech) works great)

#### 1. Start the Backend API

```bash
cd backend
dotnet restore
dotnet run --project DevTrack.API --launch-profile http
```

API listens on `http://localhost:5165` (Swagger UI at `/swagger`). Configure `DATABASE_URL` and `JWT_SECRET_KEY` via environment variables or user secrets.

#### 2. Start the Frontend

```bash
cd frontend/devtrack-web
npm install
cp .env.example .env.local
# Ensure NEXT_PUBLIC_API_URL=http://localhost:5165/api/v1
npm run dev
```

Open http://localhost:3000.

---

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes (prod) | Postgres connection string (`postgres://...`); auto-normalized with SSL required unless `sslmode=disable` is set. |
| `JWT_SECRET_KEY` / `Jwt__SecretKey` | Yes (prod) | Random signing secret (**≥ 32 characters**). |
| `AllowedOrigins` / `ALLOWED_ORIGINS` | Yes (prod) | Comma-separated frontend origins for CORS with credentials. Non-Development startup fails closed if unset. |
| `NEXT_PUBLIC_API_URL` | Frontend | Browser API base URL (e.g. `http://localhost:5165/api/v1` locally, or `/api/v1` with `API_PROXY_TARGET`). |
| `API_PROXY_TARGET` | Optional | Enables Next.js rewrite from `/api/v1/:path*` to the deployed API for same-origin `HttpOnly` cookies. |
| `Adzuna__AppId` / `Adzuna__AppKey` | Optional | Free keys from [developer.adzuna.com](https://developer.adzuna.com/) to enable the 4th job feed. |
| `Adzuna__Country` | Optional | Adzuna market code (`gb`, `us`, `in`, `de`, etc.). Defaults to `gb`. |
| `RESEND_API_KEY` / `Resend__ApiKey` | Optional | Enables interview & 7-day follow-up reminder digests via [Resend](https://resend.com). |
| `Resend__FromEmail` | Optional | Sender address (defaults to `DevTrack <onboarding@resend.dev>`). |
| `Reminders__IntervalMinutes` | Optional | Reminder worker cadence (defaults to `60`). |

---

## Job Feed Sources

`CompositeJobProvider` queries all configured providers in parallel, isolates failures so one flaky API never breaks the search, de-duplicates by normalized URL, and applies `TechJobFilter` when `techOnly=true`:

| Source | API Key | Notes |
| --- | --- | --- |
| **Arbeitnow** | None | Tech-heavy ATS feed; parses Unix epoch and ISO-8601 `created_at` timestamps. |
| **Remote OK** | None | Remote tech roles; decodes HTML entities and repairs UTF-8/CP1252 mojibake. |
| **Remotive** | None | Remote listings with tags and categories. |
| **Adzuna** | Optional free key | Gracefully skipped when `Adzuna:AppId` / `Adzuna:AppKey` are unset. |

---

## API Reference

All endpoints are prefixed with `/api/v1` (except `/health`). Protected routes accept the `devtrack_auth` `HttpOnly` cookie (or standard Bearer JWT header).

| Method & Endpoint | Auth | Description |
| --- | --- | --- |
| `POST /auth/register` | Public | Create a new user account (rate limited) |
| `POST /auth/login` | Public | Authenticate and set `HttpOnly` auth cookie (rate limited) |
| `POST /auth/logout` | Public | Clear auth cookie |
| `GET /auth/me` | Cookie/JWT | Return current user profile & account creation date |
| `GET /jobs?keyword=&page=&techOnly=` | Cookie/JWT | Search aggregated live job feeds |
| `POST /jobs/save` | Cookie/JWT | Save a job to shortlist (upsert by deterministic ID / source+URL) |
| `GET /jobs/saved` | Cookie/JWT | List user's saved jobs |
| `DELETE /jobs/saved/{jobId}` | Cookie/JWT | Remove a saved job |
| `POST /applications/apply` | Cookie/JWT | Create a tracked application |
| `GET /applications` | Cookie/JWT | List all tracked applications |
| `GET /applications/{id}` | Cookie/JWT | Fetch a single application |
| `PUT /applications/{id}` | Cookie/JWT | Update status, date-only interview date, or notes |
| `DELETE /applications/{id}` | Cookie/JWT | Delete a tracked application |
| `GET /profile` / `PUT /profile` | Cookie/JWT | Read or update quick-apply profile details |
| `GET /profile/resume` | Cookie/JWT | Download uploaded resume file |
| `GET /profile/resume/info` | Cookie/JWT | Get resume metadata (`404` when none uploaded) |
| `PUT /profile/resume` | Cookie/JWT | Upload resume (`PDF`, `DOC`, `DOCX`, `TXT`, max 5 MB) |
| `POST /profile/resume/parse` | Cookie/JWT | Extract contact info, years of experience, and skills |
| `DELETE /profile/resume` | Cookie/JWT | Remove uploaded resume |
| `GET /searches` / `POST /searches` | Cookie/JWT | List or save reusable job searches |
| `DELETE /searches/{id}` | Cookie/JWT | Delete a saved search |
| `POST /notifications/test` | Cookie/JWT | Send a reminder test email via Resend |
| `GET /health` | Public | Liveness probe |

---

## Testing

```bash
# Backend (116 xUnit tests)
dotnet test backend/DevTrack.sln

# Frontend (typecheck, lint, 33 Vitest tests, production build)
cd frontend/devtrack-web
npx tsc --noEmit
npm run lint
npm test
npm run build
```

---

## Additional Documentation

- [Development Guide](docs/DEVELOPMENT.md) — Local setup, EF migrations, Resend & Adzuna configuration
- [Deployment Guide](docs/DEPLOYMENT.md) — Docker Compose, Neon Postgres, Render, Railway, Fly.io, and VPS checklist

---

<div align="center">

Built by **[Abhinandan](https://github.com/Abhinandan789)** · Deployed on **Vercel** + **Render** + **Neon**

</div>
