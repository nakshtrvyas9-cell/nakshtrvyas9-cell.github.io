# Elegance Salon — Deployment Guide

## 1. Prerequisites

- Node.js 20 LTS or newer
- PostgreSQL 15+ (with `btree_gist` extension available — standard in PostgreSQL)
- HTTPS termination (reverse proxy, managed platform, or CDN)

## 2. Environment Configuration

Copy `.env.example` to `.env` and set production values:

| Variable | Production guidance |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Provided by host (e.g. `4000` or `$PORT`) |
| `DATABASE_URL` | Managed PostgreSQL connection string (TLS enabled) |
| `CORS_ORIGINS` | Exact frontend origin(s), comma-separated, no wildcards |
| `COOKIE_SECURE` | `true` (HTTPS only) |
| `COOKIE_SAME_SITE` | `none` if frontend and API are on different sites; `lax` if same site |
| `SESSION_TTL_DAYS` | `7` |
| `BCRYPT_ROUNDS` | `12` |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Real SMTP provider for password reset emails |
| `CLIENT_APP_URL` | Public frontend URL used in reset links |
| `SALON_TIMEZONE` | IANA timezone, e.g. `Asia/Karachi` |
| `LOG_LEVEL` | `info` |

> **Cross-site cookies:** if the frontend is on `https://example.com` and the API is on `https://api.example.com`, use `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`. Browsers require HTTPS for `SameSite=None`. `CORS_ORIGINS` must contain the exact frontend origin and CORS credentials are enabled.

Secrets must never be committed. `.env` is gitignored.

## 3. Database Migrations & Seed

```bash
npm ci
npx prisma generate
npx prisma migrate deploy     # applies versioned SQL migrations (including btree_gist exclusion constraint)
npm run prisma:seed            # optional: seed admin, staff, services, products, reviews
```

Migrations are version-controlled under `prisma/migrations/`. Never edit applied migrations; add a new one with `npx prisma migrate dev --name <change>`.

### Backups

Use managed PostgreSQL automated backups, or schedule logical backups:

```bash
pg_dump --format=custom --file="backup-$(date +%F).dump" "$DATABASE_URL"
pg_restore --clean --if-exists --dbname="$DATABASE_URL" backup.dump
```

## 4. Running the API

```bash
npm start
```

Health endpoint: `GET /health` and `GET /api/v1/health` (checks DB connectivity).

Reverse proxy requirements:
- Forward `X-Forwarded-For` / `X-Forwarded-Proto` (Express `trust proxy` is enabled).
- Terminate TLS.
- Do not expose PostgreSQL port publicly.

Graceful shutdown handles `SIGTERM` / `SIGINT`: drains HTTP connections and disconnects Prisma.

## 5. Frontend Build & Integration

The React app uses a centralized API client (`src/api/client.js`) with `credentials: 'include'`.

Development (Vite proxy, no CORS issues):
```bash
# terminal 1
cd backend && npm run dev
# terminal 2
npm run dev
```
Vite proxies `/api` → `http://localhost:4000` (override via `VITE_DEV_API_TARGET`).

Production build:
```bash
VITE_API_BASE_URL="https://api.example.com" npm run build
```
Deploy the resulting `dist/` to any static host. All existing routes (`/`, `/contact`, `/login`, `/register`, `/account`, `/staff/*`, `/admin/*`) remain unchanged. If the static host does not provide SPA fallback rewrites, copy `dist/index.html` to `dist/404.html` (as done for GitHub Pages).

## 6. Security Checklist

- [ ] Strong, unique `DATABASE_URL` credentials over TLS
- [ ] `COOKIE_SECURE=true`, appropriate `COOKIE_SAME_SITE`
- [ ] Exact `CORS_ORIGINS` (no `*`)
- [ ] HTTPS enforced everywhere
- [ ] SMTP configured for password resets
- [ ] Seeded demo passwords replaced before public launch (`admin@admin.com`, `staff123`)
- [ ] Rate limits tuned (`globalRateLimit`, `authRateLimit`)
- [ ] Structured logs shipped to a log aggregator (Pino JSON to stdout)
- [ ] Automated DB backups and restore drills
- [ ] Exclusion constraint present (`\d "AppointmentItem"` shows `appointment_item_no_overlap`)

## 7. Local Docker PostgreSQL

```bash
docker run -d --name elegance-postgres \
  -e POSTGRES_USER=elegance -e POSTGRES_PASSWORD=elegance_dev \
  -e POSTGRES_DB=elegance_salon -p 5432:5432 postgres:16-alpine

docker exec elegance-postgres psql -U elegance -d elegance_salon -c "CREATE DATABASE elegance_salon_test;"
npm run db:setup
npm test
```
