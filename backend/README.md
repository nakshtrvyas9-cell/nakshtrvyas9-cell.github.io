# Elegance Salon Backend

Node.js + Express + PostgreSQL + Prisma + Zod API for the Elegance Salon React frontend.

## Quick Start

```bash
cd backend
cp .env.example .env        # set DATABASE_URL (see docs/DEPLOYMENT.md for Docker Postgres)
npm install
npm run db:setup            # prisma generate + migrate deploy + seed
npm run dev                 # http://localhost:4000/api/v1
npm test                    # 21 automated tests against isolated TEST_DATABASE_URL
```

Demo logins after seed: `admin@admin.com` / `admin`, `john@elegancesalon.com` / `staff123`.

## Key Features

- HttpOnly cookie sessions (hashed opaque tokens in DB), bcrypt password hashing, RBAC (`CLIENT`, `STAFF`, `ADMIN`), password reset
- Normalized PostgreSQL schema (13 models) with UUIDs, integer money, timezone-aware timestamps, indexes, and versioned migrations
- Transactional appointment engine with `pg_advisory_xact_lock` + `btree_gist` exclusion constraint preventing double-booking even under concurrency
- Services, staff/availability, reviews, inventory ledger, admin dashboard & reports under `/api/v1`
- Helmet, strict CORS, rate limiting, CSRF origin guard, Zod validation, Pino structured logging, graceful shutdown, health check
- Frontend integration via `src/api/client.js` and updated `AuthContext`, `StaffContext`, `AppointmentContext` — existing UI, design, animations and routes preserved

## Documentation

- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
