# DevTrack — Deployment Guide

Deploy the whole app (API + frontend) with Docker Compose and a free managed
Postgres (Neon). Everything in this repo is container-ready.

```
docker-compose.yml          Production stack: API + web (uses an external DB)
docker-compose.local.yml    Local override: adds a bundled Postgres container
backend/Dockerfile          .NET 8 multi-stage build
frontend/devtrack-web/Dockerfile  Next.js standalone build
.env.example                Template for your environment values
```

---

## 1. Get a free Postgres (Neon)

Neon is serverless Postgres with a generous free tier — no credit card needed.

1. Sign up at https://neon.tech (or via your preferred provider — any Postgres
   works: Supabase, Railway, Fly.io, Aiven…).
2. **Create a project** and open **Connection Details**.
3. Copy the **pooled connection string**, which looks like:
   `postgres://user:password@ep-xxxx.eu-central-1.aws.neon.tech/devtrack?sslmode=require`
   - The app accepts this `postgres://` URL directly (`DATABASE_URL`); it is
     parsed and hardened (SSL required) at startup.
4. Keep it handy — it goes in your `.env` as `DATABASE_URL`.

## 2. Configure the environment

```bash
cp .env.example .env
```

Fill in at least:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | ✅ | Your Neon (or any Postgres) connection string |
| `JWT_SECRET_KEY` | ✅ | ≥32 chars. Generate: `openssl rand -base64 48` |
| `NEXT_PUBLIC_API_URL` | build-time | URL the **browser** uses to reach the API |
| `RESEND_API_KEY` | optional | Email reminders (see DEVELOPMENT.md) |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` | optional | Extra Adzuna job source |
| `ALLOWED_ORIGINS` | production | Comma-separated CORS origins, e.g. `https://app.example.com` |
| `API_PORT` / `WEB_PORT` | optional | Host ports (defaults 5165 / 3000) |

> `NEXT_PUBLIC_*` values are inlined at **build** time. If you change the API
> URL you must rebuild the web image (`docker compose build web`).

## 3. Run it

### Full local stack (bundled Postgres)

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build -d
```

- Frontend: http://localhost:3000
- API (Swagger): http://localhost:5165/swagger
- Postgres runs in a container; the API applies EF migrations on startup.
  The local override uses `?sslmode=disable` — the app only forces TLS when a
  connection string does not specify an explicit SSL mode.

### Production-style (Neon / external DB)

```bash
docker compose up --build -d
```

Migrations apply automatically on API startup.

### Verify

```bash
curl http://localhost:5165/health        # {"status":"Healthy"}
```

Then register an account in the UI and click **Send test email** on the
Applications page to confirm email reminders.

## 4. Deploy to a host

The images are plain Docker images, so any Docker host works:

- **VPS (DigitalOcean / Hetzner / Linode):** install Docker + Compose, clone the
  repo, `cp .env.example .env`, fill values, `docker compose up -d`. Add a
  reverse proxy (Caddy/Nginx) for TLS.
- **Fly.io:** `fly launch` with `dockerfile: backend/Dockerfile` and a second
  app for the web image, or run both services in one Fly machine via Compose
  (`fly deploy` with `docker-compose.yml`).
- **Railway / Render:** point at the repo, set the Dockerfile paths, and
  configure the env vars from `.env.example` in their dashboards.
- **Kubernetes / Portainer / Coolify:** build the two images, wire the same env
  vars, and expose ports 80 (API) and 3000 (web).

### Production checklist

- [ ] `JWT_SECRET_KEY` set (≥32 chars, random, **never** the dev key)
- [ ] `DATABASE_URL` points at the real database
- [ ] `ALLOWED_ORIGINS` includes your frontend origin(s)
- [ ] `NEXT_PUBLIC_API_URL` was set at web-image build time
- [ ] TLS is terminated (reverse proxy or platform) so tokens travel over HTTPS
- [ ] Background workers (job sync + reminders) are running — visible in API logs
- [ ] Only one API replica runs if you want guaranteed single-send reminders
      (see ReminderWorker)

## 5. Updating

```bash
git pull
docker compose up --build -d
```

New EF migrations apply automatically on API restart.
