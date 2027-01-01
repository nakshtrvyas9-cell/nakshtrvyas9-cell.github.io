# Elegance Salon — REST API Reference

Base URL: `/api/v1` (development: `http://localhost:4000/api/v1`, proxied through Vite at `/api`).

## Conventions

- All responses are JSON with `{ success: true, data, message?, meta? }` or `{ success: false, error: { code, message, details? } }`.
- Authentication uses a **secure HttpOnly cookie** (`elegance_session`) containing an opaque 256-bit token; only its SHA-256 hash is stored in the `Session` table. No token is ever returned in a response body or stored in `localStorage`.
- State-changing requests from browsers require a matching `Origin` header from `CORS_ORIGINS` (CSRF protection).
- Money is stored in integer minor units (`priceMinor`, cents for USD) and exposed both as minor units and display strings (`price: "$30"`).
- Pagination parameters: `page` (default 1), `limit` (default 20, max 100), `sortBy`, `sortOrder` (`asc`/`desc`), `search`. Meta contains `total`, `totalPages`, `hasNext`, `hasPrev`.
- Validation failures return `400` with `error.details[]` describing each field path.
- Role hierarchy: `CLIENT`, `STAFF`, `ADMIN`. Authorization is enforced exclusively from the database session, never from client-supplied role fields.

---

## Health

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/health` | Public | Liveness + database connectivity check |

---

## Authentication (`/auth`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a CLIENT account and start a session |
| POST | `/auth/login` | Public | Login with email/password, optional `rememberMe` (30-day session) |
| POST | `/auth/logout` | Authenticated | Revoke current session and clear cookie |
| GET | `/auth/me` | Authenticated | Current user (includes staff profile & schedule for STAFF) |
| POST | `/auth/forgot-password` | Public | Email a single-use reset link (generic response prevents enumeration) |
| POST | `/auth/reset-password` | Public | Consume reset token, update password, revoke all sessions |
| POST | `/auth/change-password` | Authenticated | Verify current password, update password, revoke all sessions |

**Register / Login example**
```json
POST /api/v1/auth/login
{ "email": "admin@admin.com", "password": "admin", "rememberMe": true }
```
Response: `200 { "success": true, "data": { "user": { "id": "...", "name": "Admin User", "role": "admin", ... } } }` + `Set-Cookie: elegance_session=...; HttpOnly; SameSite=Lax; Path=/`.

---

## Users (`/users`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/users/me` | Authenticated | Detailed current user profile |
| PATCH | `/users/me` | Authenticated | Update `name`, `email`, `phone`, `avatar` |
| GET | `/users/me/appointments` | Authenticated | Own appointments (paginated) |

---

## Services (`/services`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/services` | Public | List services (`category`, `isActive`, `search`, pagination) |
| GET | `/services/:id` | Public | Get single service with assigned staff |
| POST | `/services` | ADMIN | Create service |
| PATCH | `/services/:id` | ADMIN | Update service |
| DELETE | `/services/:id` | ADMIN | Delete or soft-deactivate if booked |

Create body: `{ "name": "Hot Towel Shave", "category": "Shaving", "priceMinor": 2500, "durationMinutes": 30, "currency": "USD" }`.

---

## Staff (`/staff`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/staff` | Public | List staff (`status`, `specialty`, `search`, pagination) |
| GET | `/staff/:id` | Public | Staff profile with schedule, specialties, rating, commission |
| POST | `/staff` | ADMIN | Create user + staff profile + availability + specialty links |
| PATCH | `/staff/:id` | ADMIN or self | Update profile (self cannot change status, rating, commission, job title, email) |
| DELETE | `/staff/:id` | ADMIN | Delete or deactivate if booking history exists |
| GET | `/staff/:id/appointments` | ADMIN or self | Appointments assigned to this staff member |
| PUT | `/staff/:id/availability` | ADMIN or self | Replace weekly availability (`availability[]` max 7 entries) |

Availability entry: `{ "dayOfWeek": 1, "startTime": "09:00", "endTime": "17:00", "isAvailable": true }` (`0` = Sunday).

---

## Appointments (`/appointments`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/appointments/availability` | Public | Available staff for a service/date/time or full day slot grid |
| GET | `/appointments` | Authenticated | Role-scoped appointments (CLIENT: own; STAFF: assigned; ADMIN: all) |
| GET | `/appointments/:id` | Authenticated | Get appointment (owner / assigned staff / admin) |
| POST | `/appointments` | Public or Authenticated | Create booking (guest bookings supported) |
| PATCH | `/appointments/:id` | ADMIN / assigned STAFF | Update status, notes, contact info, date/time, or item assignments |
| POST | `/appointments/:id/cancel` | Owner / assigned STAFF / ADMIN | Cancel and release the stylist slot |
| POST | `/appointments/:id/reschedule` | Owner / assigned STAFF / ADMIN | Validate new slot and reassign items atomically |
| DELETE | `/appointments/:id` | Owner / assigned STAFF / ADMIN | Hard-delete a booking |

**Create booking example**
```json
POST /api/v1/appointments
{
  "name": "Test Client",
  "email": "client@example.com",
  "phoneNumber": "0336-3090793",
  "date": "2027-01-04",
  "time": "12:00",
  "serviceNames": ["Haircut", "Beard Trim"],
  "message": "Short on the sides"
}
```
`services`, `serviceNames`, or `selectedService` may be used to reference services (by UUID or name).

**Booking engine guarantees**
1. Backend resolves active services, durations, and authoritative prices.
2. Rejects Sundays and slots outside the configured salon window (default 11:00–20:00).
3. Checks staff status, weekly availability, time-off, specialties, and overlapping `AppointmentItem` ranges.
4. Serializes concurrent requests for the same date with `pg_advisory_xact_lock` inside a Prisma transaction.
5. PostgreSQL `EXCLUDE USING gist (staffProfileId WITH =, tstzrange(startAt, endAt, '[)') WITH &&) WHERE (status NOT IN ('CANCELLED','NO_SHOW'))` makes overlapping bookings impossible even across direct database writers; violations become `409 Conflict`.
6. Cancellation sets status `CANCELLED` (preserving history while freeing the slot).

Appointment statuses (DB / UI): `AWAITING_CONFIRMATION` → `"Awaiting Confirmation"`, `CONFIRMED` → `"Confirmed"`, `CHECKED_IN` → `"Checked In"`, `IN_PROGRESS` → `"In Progress"`, `COMPLETED` → `"Completed"`, `CANCELLED` → `"Cancelled"`, `NO_SHOW` → `"No Show"`. Legacy `"Pending"` maps to `AWAITING_CONFIRMATION`.

---

## Reviews (`/reviews`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/reviews` | Public | Published reviews (ADMIN/STAFF may pass `includeUnpublished=true`) |
| POST | `/reviews` | Authenticated | Submit a review (`rating` 1–5, `comment`, optional `appointmentId`/`staffProfileId`) |
| PATCH | `/reviews/:id` | Author or ADMIN | Edit review (only ADMIN can change `isPublished`) |
| DELETE | `/reviews/:id` | Author or ADMIN | Delete review |

---

## Inventory (`/inventory`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/inventory` | ADMIN, STAFF | List products with computed `low` / `critical` flags |
| GET | `/inventory/transactions` | ADMIN, STAFF | Stock movement ledger |
| GET | `/inventory/:id` | ADMIN, STAFF | Product details |
| POST | `/inventory` | ADMIN | Create product |
| PATCH | `/inventory/:id` | ADMIN | Update product |
| DELETE | `/inventory/:id` | ADMIN | Delete product |
| POST | `/inventory/:id/transactions` | ADMIN, STAFF | Record `IN`, `OUT`, or `ADJUSTMENT` with row-level locking |

---

## Admin (`/admin`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/admin/dashboard/stats` | ADMIN | Revenue, appointment count, active staff, low stock, today's roster, recent bookings |
| GET | `/admin/dashboard/revenue` | ADMIN | Revenue series grouped by `day` or `month` with optional `from`/`to` |
| GET | `/admin/dashboard/appointments` | ADMIN | Paginated/filterable appointments |
| GET | `/admin/users` | ADMIN | Paginated users |
| GET | `/admin/inventory` | ADMIN | Paginated inventory |
| GET | `/admin/reports` | ADMIN | Status breakdown, top services, staff performance & commissions |
