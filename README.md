<div align="center">

# DevTrack.

**Discover remote tech roles, triage listings in split view, import applications from any platform (Manual, CSV, `.eml`, or Resend inbound email), manage a 5-stage Kanban pipeline with full status history, and schedule timezone-safe interviews — all in one calm workspace.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-dev--track--seven.vercel.app-FF4F17?style=for-the-badge)](https://dev-track-seven.vercel.app)
[![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![Next.js 14](https://img.shields.io/badge/Next.js-14-111111?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-00E594?style=for-the-badge&logo=postgresql&logoColor=052e1e)](https://neon.tech/)
[![Tests](https://img.shields.io/badge/Tests-191%20passing-1FA836?style=for-the-badge)](#testing)

<br />

<img src="docs/screenshots/dashboard-light.png" alt="DevTrack Overview Dashboard in Light mode" width="100%" />

</div>

---

## Why DevTrack?

Job searches sprawl across five browser tabs, spreadsheets, and scattered confirmation emails. **DevTrack** brings the entire loop into one full-stack workspace built with **ASP.NET Core 8 (Clean Architecture)** and **Next.js 14 (App Router, TypeScript, Tailwind CSS v4)**:

- **4-Source Job Aggregation** — Live remote listings from **Arbeitnow**, **Remote OK**, **Remotive**, and optional **Adzuna**, de-duplicated and filtered with a precision `Tech only` toggle.
- **Split-Pane Job Triage** — Scan a scrollable queue beside a live reading pane, bulk-save or bulk-apply, and keep saved searches synced to the URL.
- **5-Stage Table + Kanban Pipeline & Status History** — Switch smoothly between a multi-column **Table + 380px Detail Drawer** (with an automatic **Status Timeline**) and a drag-and-drop **Kanban Board** (`Applied` → `Assessment` → `Interview` → `Offer` / `Rejected`).
- **Cross-Platform Application Importer** — One transport-agnostic parser powers **Manual `+ Add`**, **CSV import/export** (RFC 4180, formula-injection safe, noon-UTC dates, validation), **`.eml` drag-and-drop**, and a **Resend inbound email webhook** (`Svix HMAC-SHA256` verified) feeding the **`/imports`** review queue.
  - Platform extractors for **Wellfound**, **Naukri** *(including **AmbitionBox → Naukri** confirmation emails)*, **LinkedIn**, **Greenhouse**, **Lever**, **Workday**, **Ashby**, and direct HR emails.
  - **Smart matching & conflict guard:** matches existing cards by exact job URL (preserving identity query params like `currentJobId`) or normalized company + role within **180 days**, advances stages automatically on follow-ups, merges intra-batch transitions chronologically, and flags regressions from `Offer`/`Rejected` or ahead stages as **`Conflict`** instead of silently downgrading.
- **Accurate PDF Resume Auto-Fill (`PdfPig`)** — Upload a PDF/DOC/DOCX/TXT resume once, extract contact info, years of experience, and skills using **UglyToad.PdfPig** (skipping XMP/C2PA metadata streams with O(1) adjacent-baseline grouping), and download it back anytime.
- **Timezone-Safe Interview Calendar** — Date-only `All day` interviews with one-click RFC 5545 `VALUE=DATE` `.ics` export so events never shift across timezones.
- **Dual Editorial Themes + `⌘K` Command Palette** — Crisp white Light mode (default) and a concrete-silver / vinyl-black / acid-green Studio alternate theme, with `Bricolage Grotesque` + `Inter` typography and a mobile 5-tab bottom navigation bar.
- **Security-First Design** — `HttpOnly` cookie JWT authentication (same-origin `/api/v1` proxy rewrite in production), fail-closed production CORS validation, rate-limited auth endpoints, unique DB constraints, formula-safe CSV exports, and constant-time Svix HMAC-SHA256 webhook verification with a 5-minute replay window.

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

### Applications — Table, Detail Drawer, Status Timeline & 5-Stage Kanban

Track every submitted application in your preferred view: click any row to open the docked **Detail Drawer** (stage selector chips, date-only interview picker, editable notes, 7-day follow-up nudge, and **Status Timeline**), toggle to **Board** to drag roles across `Applied → Assessment → Interview → Offer → Rejected`, or use **`+ Add application`**, **`Import .eml`**, **`Import CSV`**, and **`Export CSV`** right from the toolbar.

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
| **Backend** | ASP.NET Core 8 Web API, Entity Framework Core 8, Clean Architecture, `UglyToad.PdfPig` |
| **Database** | PostgreSQL (configured for [Neon](https://neon.tech) serverless Postgres; local Docker override included) |
| **Email & Jobs** | Resend (outbound reminders + inbound webhook via Svix), Arbeitnow, Remote OK, Remotive, Adzuna (optional key) |
| **Testing & CI** | xUnit (**153 backend tests**), Vitest (**38 frontend tests**), ESLint, Roslyn analysis, GitHub Actions |
| **Deployment** | Vercel (Next.js frontend + `/api/v1` proxy rewrite), Render (Dockerized .NET 8 API), Docker Compose |

---

## Architecture

```text
DevTrack/
├── backend/
│   ├── DevTrack.Domain/            # Entities (User, UserProfile, Job, SavedJob, Application, ApplicationStatusHistory, InboundEmailImport, SavedSearch) & enums
│   ├── DevTrack.Application/       # Services, DTOs, interfaces, TechJobFilter, CsvApplicationParser, EmlMessageParser, JobEmailParser, InboundImportService
│   ├── DevTrack.Infrastructure/    # EF Core DbContext & migrations, repositories, JWT, job providers, Resend outbound/inbound clients, SvixWebhookVerifier, PdfPig resume parser
│   ├── DevTrack.API/               # Controllers, HttpOnly cookie auth, CORS, rate limiting, ResendWebhookController, ReminderWorker, Swagger
│   ├── DevTrack.Tests/             # 153 xUnit unit & integration tests
│   └── Dockerfile                  # .NET 8 multi-stage container image
├── frontend/
│   └── devtrack-web/
│       ├── app/(auth)/             # /login, /register
│       ├── app/(app)/              # /dashboard, /jobs, /saved, /applications, /imports, /calendar
│       ├── components/             # Sidebar, Navbar, CommandPalette, MobileBottomNav, ThemeProvider, Add/CSV/.eml modals, UI primitives
│       ├── services/               # Typed API clients (auth, jobs, applications, imports, profile, resume, searches, notifications)
│       ├── utils/                  # apiClient (credentials: include), auth display helpers, formula-safe CSV, date-only & .ics helpers
│       ├── tests/                  # 38 Vitest unit tests
│       └── Dockerfile              # Next.js standalone container image
├── docs/
│   ├── DEVELOPMENT.md              # Local dev setup & provider configuration
│   ├── DEPLOYMENT.md               # Docker Compose, Neon, Render, and VPS deployment guide
│   └── screenshots/                # README screenshots
├── docker-compose.yml              # Production-style compose (external Postgres / Neon)
└── docker-compose.local.yml        # Local override (adds bundled Postgres container)
```

### Inbound Email Importer Flow (Zero Google OAuth / No Custom Domain Needed)

```text
Forwarded Job Email ──► <token>@<id>.resend.app
                            └──► Resend ("email.received" webhook)
                                    └──► Render: POST /api/v1/webhooks/resend/inbound
                                            ├── Verify Svix HMAC-SHA256 signature (5-min replay window)
                                            ├── Match user by <token> & deduplicate by MessageId
                                            ├── Fetch full text/HTML via Resend Receiving API
                                            ├── Parse via JobEmailParser (same engine as .eml drag-and-drop)
                                            └── Queue in InboundEmailImports (Pending)
                                                    └──► /imports UI: Create / Update / Conflict / Skip + inline edit + Accept / Ignore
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
| `RESEND_API_KEY` / `Resend__ApiKey` | Optional | Full-access key from [Resend](https://resend.com) for outbound reminders **and** fetching received inbound email bodies. |
| `Resend__FromEmail` | Optional | Sender address (defaults to `DevTrack <onboarding@resend.dev>`, which delivers only to your Resend account email until a custom domain is verified). |
| `RESEND_INBOUND_DOMAIN` / `Resend__InboundDomain` | Optional | Resend receiving domain (e.g. `<id>.resend.app`) used to render each user's unique forwarding address on `/imports`. |
| `RESEND_WEBHOOK_SECRET` / `Resend__WebhookSecret` | Optional | Svix signing secret (`whsec_...`) used to verify `POST /api/v1/webhooks/resend/inbound`. |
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
| `POST /auth/register` | Public | Create a new user account with unique inbound forwarding token (rate limited) |
| `POST /auth/login` | Public | Authenticate and set `HttpOnly` auth cookie (rate limited) |
| `POST /auth/logout` | Public | Clear auth cookie |
| `GET /auth/me` | Cookie/JWT | Return current user profile & account creation date |
| `GET /jobs?keyword=&page=&techOnly=` | Cookie/JWT | Search aggregated live job feeds |
| `POST /jobs/save` | Cookie/JWT | Save a job to shortlist (upsert by deterministic ID / source+URL) |
| `GET /jobs/saved` | Cookie/JWT | List user's saved jobs |
| `DELETE /jobs/saved/{jobId}` | Cookie/JWT | Remove a saved job |
| `POST /applications/apply` | Cookie/JWT | Create a tracked application (supports manual entry with empty `jobId` + dedicated `Job` row) |
| `GET /applications` | Cookie/JWT | List all tracked applications |
| `GET /applications/{id}` | Cookie/JWT | Fetch a single application |
| `PUT /applications/{id}` | Cookie/JWT | Update status, date-only interview date, or notes (logs status history on stage changes) |
| `DELETE /applications/{id}` | Cookie/JWT | Delete a tracked application |
| `GET /applications/{id}/history` | Cookie/JWT | Retrieve automatic status transition timeline |
| `POST /applications/import/csv/preview` | Cookie/JWT | Preview & validate CSV rows with duplicate/date checks (max 2 MB) |
| `POST /applications/import/csv` | Cookie/JWT | Commit confirmed CSV rows (noon-UTC date-only anchoring) |
| `POST /applications/import/eml/preview` | Cookie/JWT | Parse up to 20 `.eml` files (5 MB each, 25 MB total) with confidence scoring, signals & conflict detection |
| `POST /applications/import/eml` | Cookie/JWT | Commit confirmed `.eml` creates, forward stage updates, and explicit overrides |
| `GET /imports/address` | Cookie/JWT | Retrieve user's unique forwarding email address & live webhook status |
| `GET /imports?state=Pending` | Cookie/JWT | List queued inbound emails enriched with live `Create / Update / Conflict / Skip` matching |
| `POST /imports/{id}/accept` | Cookie/JWT | Accept/edit a queued inbound email into Applications (preserves conflict guard) |
| `POST /imports/{id}/ignore` | Cookie/JWT | Dismiss a queued inbound email |
| `POST /webhooks/resend/inbound` | Svix HMAC | Receive Resend `email.received` webhooks, verify signature, fetch body, parse & queue |
| `GET /profile` / `PUT /profile` | Cookie/JWT | Read or update quick-apply profile details |
| `GET /profile/resume` | Cookie/JWT | Download uploaded resume file |
| `GET /profile/resume/info` | Cookie/JWT | Get resume metadata (`404` when none uploaded) |
| `PUT /profile/resume` | Cookie/JWT | Upload resume (`PDF`, `DOC`, `DOCX`, `TXT`, max 5 MB) |
| `POST /profile/resume/parse` | Cookie/JWT | Extract contact info, years of experience, and skills via `UglyToad.PdfPig` |
| `DELETE /profile/resume` | Cookie/JWT | Remove uploaded resume |
| `GET /searches` / `POST /searches` | Cookie/JWT | List or save reusable job searches |
| `DELETE /searches/{id}` | Cookie/JWT | Delete a saved search |
| `POST /notifications/test` | Cookie/JWT | Send a reminder test email via Resend |
| `GET /health` | Public | Liveness probe |

---

## Testing

```bash
# Backend (153 xUnit tests)
dotnet test backend/DevTrack.sln

# Frontend (typecheck, lint, 38 Vitest tests, production build)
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
