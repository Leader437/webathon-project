# Backend Log (Laptop B)

_Last updated: 2026-12-06 · MVP and post-MVP additions on `main`; admin panel on `feature/admin-panel`_

Per [PARALLEL_WORK.md](PARALLEL_WORK.md) this is the only shared-folder doc the backend laptop writes. Items marked **→ shared docs** should be copied into the owning doc by Laptop A at integration.

## Status

**Backend MVP complete and verified locally** against the Neon database. All endpoints in [API_CONTRACT.md](API_CONTRACT.md) are implemented. No deployment has been done.

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run lint` (ESLint + Prettier) | clean |
| `npm run build` | OK → `dist/main.js` |
| `npm test` (unit) | 6 / 6 pass (MVP); 22 / 22 with the post-MVP additions and the admin panel |
| `npm run test:e2e` (local Postgres only) | 13 / 13 pass (MVP), incl. concurrent-accept overbooking test; 20 / 20 with the post-MVP additions; 28 / 28 with the admin panel |
| Manual curl run on Neon: register → login → post trip → search → request → accept → pickup → start → check-in → deliver → tracking → dashboards | all expected status codes, no 5xx |
| Login rate limit | 11th bad login within a minute → 429 |

## How to run

```bash
cd backend
cp .env.example .env        # fill DATABASE_URL (pooled), DIRECT_URL (direct), JWT_ACCESS_SECRET
npm install                 # also runs prisma generate
npx prisma migrate deploy   # or `migrate dev` while changing the schema
npx prisma db seed          # 25 cities; + demo data when SEED_DEMO_DATA=true
npm run start:dev           # http://localhost:3000/api
```

Demo accounts (only when seeded with `SEED_DEMO_DATA=true`): carrier `03001111111`, shipper `03002222222`, password `demo1234`.

E2E tests use a **local** throwaway database and refuse any non-localhost host:

```bash
createdb wapsiload_test
DATABASE_URL=postgresql://$USER@localhost:5432/wapsiload_test DIRECT_URL=$DATABASE_URL npx prisma migrate deploy
npm run test:e2e
```

## Modules (`backend/src/modules`)

auth · users · cities · pricing · trips · search · shipments · delivery · tracking (check-ins + public tracking) · dashboard · admin · health. Cross-cutting code in `src/common` (guards, decorators, error filter, mappers, utils) and `src/config` (validated env, pricing constants).

Request pipeline: helmet → cookie-parser → CORS (explicit origins, credentials) → Throttler (120/min; auth 10/min; deliver 20/min) → CSRF header guard (`X-Requested-With: wapsiload` on mutations) → JWT cookie guard (`@Public()` opt-out) → Roles guard → ValidationPipe (whitelist, forbidNonWhitelisted) → controller → service → Prisma. Errors → `AllExceptionsFilter` (contract envelope, no stack traces).

## Database (→ shared docs: DATABASE_DESIGN.md)

- Migration `prisma/migrations/20261206054845_init` applied to Neon. Implements DATABASE_DESIGN.md with the PARALLEL_WORK.md deltas: no `trucks`, `refresh_tokens`, `ratings`; `trips.truck_type` + `trips.truck_reg_no`; no rating columns on `users`.
- Hand-written in the migration: `trips_booked_within_capacity` CHECK (0 ≤ booked_kg ≤ capacity_kg), capacity/rate range CHECKs, phone format CHECKs, pricing consistency CHECK (freight = commission + payout), OTP attempts 0–5, check-in bounding box, proof mime/size CHECKs, and the partial unique index `shipments_one_active_per_shipper_trip`.
- Capacity is reserved on accept with a conditional `UPDATE trips … WHERE booked_kg + w <= capacity_kg` inside a transaction, backed by the CHECK. Every status change is a conditional `updateMany` on the current status plus a `shipment_events` row.
- Prisma preview feature `relationJoins` enabled (one SQL query per nested read).
- Seed (`prisma/seed.ts`) is idempotent and never deletes; it is **not** run on deploy.

## Environment variables (→ shared docs: ENVIRONMENT_VARIABLES.md)

See `backend/.env.example`. Changes vs the planned table:

| Variable | Change |
|---|---|
| `DATABASE_URL` | **Do not add `pgbouncer=true`.** Measured: with it every query took ~1.3 s from Pakistan vs ~0.24 s without (Prisma disables prepared statements and adds round trips). Neon's pooler supports prepared statements, so the flag is unnecessary. |
| `JWT_ACCESS_TTL` | Default `7d` (MVP single cookie, no refresh token). |
| `REFRESH_TOKEN_TTL_DAYS` | Not used (refresh tokens cut). |
| `ENABLE_SWAGGER` | Optional. Default `true` outside production, `false` in production. |
| `AUTH_RATE_LIMIT` | **New**, optional. Register/login attempts per minute per client (default 10; Render sets 60). |
| `DEMO_PASSWORD` | **New**, optional, seed only. |
| `ADMIN_PHONE`, `ADMIN_PASSWORD`, `ADMIN_NAME` | **New**, optional, seed only: create the admin-panel account. Pass on the command line for one run; never store in Render. |

## Render (→ shared docs: CICD_ARCHITECTURE.md §6, DEPLOYMENT_GUIDE.md)

`render.yaml` at the repo root. Deliberate differences from the plan:

1. **Region `ohio`, not `singapore`.** The Neon project is in AWS `us-east-2`; a Singapore service would add ~250 ms to every query.
2. **Build uses `npm ci --include=dev`.** The Nest CLI and Prisma CLI are devDependencies, and `NODE_ENV=production` would otherwise skip them and break the build.
3. **`NODE_VERSION` 24**, not 20: Node 20 is end-of-life (April 2026); 24 matches the root `.nvmrc`. Backend `engines` is `>=22`.
4. **`autoDeployTrigger: commit`**, not `checksPass`: the repo has no CI workflow yet, so there are no checks to wait for. Switch back once `.github/workflows/ci.yml` exists.
5. **`AUTH_RATE_LIMIT=60`** on Render: traffic arrives through the Vercel and Render proxies, so many users can share one apparent IP; the default 10/min could lock out a busy demo.

Build: `npm ci --include=dev && npx prisma generate && npm run build && npx prisma migrate deploy` · Start: `node dist/main.js` · Health check: `/api/health` · Server binds `0.0.0.0:$PORT`. Required env on Render: `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET` (generated), `CORS_ORIGINS`, `PUBLIC_APP_URL`.

## Behaviour notes for the frontend (no contract change needed)

- Error envelope also carries `path` and `timestamp` (additive).
- `POST /trips/:id/complete` works from `OPEN` or `IN_PROGRESS`; pending requests expire.
- In a `Shipment`, `trip.truckRegNo` is unmasked for the shipper once the shipment is ACCEPTED or later; a user always sees their own phone in `shipper`/`carrier`.
- `/pricing/suggest-rate` values are clamped to the allowed trip rate range (100–100000 paisa).
- Pickup is allowed while the trip is still `OPEN` (carrier may load before pressing Start).
- Dashboard `activeTrips` = trips `IN_PROGRESS`; `upcomingTrips` = up to 5 `OPEN` trips departing today or later.
- Oversized upload (> 1 MB) → 400 `VALIDATION_FAILED`; the photo's real file signature is checked (JPEG/PNG/WebP).

## Known issues (→ shared docs: KNOWN_ISSUES.md)

- Local dev against Neon `us-east-2` from Pakistan: ~0.25 s per query round trip; multi-step actions (accept, deliver) take a few seconds locally. Not an issue once Render runs in `ohio`.
- Test data from manual curl runs exists in the Neon database (users `+92300…`/`+92301…` named "Test Carrier"/"Test Shipper" and their trips). Delete before production use, or use a separate Neon branch for production.
- `npm audit` reports advisories in dev tooling from the Nest CLI scaffold; not reviewed under the deadline.
- Render runs Node 24 (`NODE_VERSION`); local development and tests ran on Node 25.

## Not done (cut by PARALLEL_WORK.md)

Refresh-token rotation, trucks table and screens, ratings and public profiles, geolocation check-in, OTP regeneration, shipment events endpoint, Swagger, pagination. (Several of these were built later: see the two sections below.)

## Post-MVP additions (merged to `main`)

All additive, so no existing response shape changed (contract §4).

| Item | What |
|---|---|
| OTP regeneration | `POST /shipments/:id/otp/regenerate` (shipper owner): new code, attempts reset, unlocks `OTP_LOCKED`. Closes the MVP gap where a locked shipment could never be delivered. |
| Shipment history | `GET /shipments/:id/events` (parties only), oldest first, with actor role. |
| Profile | `PATCH /users/me` (name, business, email, home city), `GET /users/:id/profile` (no private data). `User` gains `email`, `homeCityId`. |
| Password change | `PATCH /users/me/password`: verifies current password; signs out all other sessions via new `users.password_changed_at` (tokens issued earlier are rejected); re-issues this session's cookie. |
| Edit trip | `PATCH /trips/:id` with safety rules (OPEN only; date before acceptance; route before any request; capacity never below booked, race-safe). |
| Nearest city | `GET /cities/nearest?lat&lng` (Pakistan bounding box) + optional `latitude`/`longitude` on check-ins. |
| Swagger | `/api/docs` via `@nestjs/swagger` CLI plugin (DTOs introspected), cookie auth + `X-Requested-With` header pre-filled. Off in production unless `ENABLE_SWAGGER=true`. |
| Observability | `X-Request-Id` on every response (incoming id accepted if well-formed), included in error envelopes and request logs; JSON log lines in production. |
| Rate limit | Public tracking routes: 60/min/client (token-guessing surface). OTP regenerate: 10/min. |
| Tests | Unit 6 → 22 (phone, geo, codes, dates, masking, image sniffing, env validation). E2E 13 → 20 (every new endpoint, incl. session revocation and OTP unlock). |

**Migration** `20261206065001_user_password_changed_at`: one nullable `ADD COLUMN`; backward-compatible, applied automatically by the Render build on merge.

Still not built (need a contract change and frontend work): refresh-token rotation, trucks table, ratings, pagination of the marketplace lists (admin lists are paginated).

## Admin panel (branch `feature/admin-panel`)

Master admin panel for running the business; contract §5. Backend module `src/modules/admin` + frontend `frontend/src/features/admin` (route `/admin`).

| Item | What |
|---|---|
| Access | Class-level `@Roles('ADMIN')` on `/api/admin/*`. Sign-up still only allows SHIPPER/CARRIER; admins come from the seed (`ADMIN_PHONE`/`ADMIN_PASSWORD`, never overwrites an existing account). |
| Overview | `GET /admin/overview?days=7\|30\|90`: delivered value, commission, payouts, deliveries, new requests/users vs the previous period; all-time totals; zero-filled daily series in Karachi days (raw SQL `date` buckets); goods and truck mix; top 5 lanes and carriers; attention counts (locked delivery codes, requests waiting > 48 h, open trips past departure); recent actions. ~20 queries in parallel. |
| Lists | Users, trips, shipments, audit: `page`/`pageSize` (≤ 100), free-text `q` (mobile numbers match as typed `0300…`), status/role filters. |
| Actions | Suspend/reactivate user (not self, not admins; takes effect on the next request because the JWT guard checks `is_active`), cancel trip, cancel shipment, reset delivery code (new code goes to the shipper only). Each needs a reason and writes `admin_actions` **in the same transaction**. Trip and shipment cancels reuse the carrier/shipper code paths (`TripsService.cancelAs`, `ShipmentsService.cancelAs`) so the integrity rules are identical. |
| Privacy | Admin responses include phones, unmasked plates and addresses, but never delivery codes or password hashes. |
| Migration | `20261206120000_admin_actions`: one new table, additive. Checked with `prisma migrate diff` (no drift). |
| Tests | 8 new e2e tests: access control, overview numbers and series, list filters + phone search, suspend/reactivate (session revoked, login blocked, 409 on repeat, 403 on self), admin trip cancel (kg released, events by admin), OTP reset (code hidden from admin, shipper sees a new one), shipment cancel, audit ordering and filters. |
| Frontend | Night sidebar + paper canvas from the landing palette; layout modelled on the Governex control panel (KPI tiles with count-up, hero card, segmented range control, cards with soft shadows). Charts are hand-drawn SVG (no chart library added). Filters live in the URL so alert cards link straight into filtered lists. Verified in the browser against a local database. |

**To use it on Render:** after merging, Render applies the migration on deploy. Then create the admin once from your machine against Neon: `ADMIN_PHONE=… ADMIN_PASSWORD=… npx prisma db seed` (see backend/README.md).

## Exact next task (→ shared docs: CURRENT_TASK.md)

Integration (11:30–11:50): merge `feature/backend` and `feature/frontend` into `development`, run both locally (frontend Vite proxy `/api` → `http://localhost:3000`), fix any contract mismatches reported by Laptop A.

## Marketplace improvements (branch `feature/marketplace-improvements`)

Contract §6. One additive migration `20261207090000_more_cities_direct_bookings_otp_lockout`.

| Item | What |
|---|---|
| Cities | 51 more (Sindh, Punjab, KP, Balochistan, GB, AJK), inserted `ON CONFLICT DO NOTHING`; seed list kept in step. |
| Direct bookings | `POST /trips/:id/bookings` (carrier owner, trip OPEN). `shipper_id` now nullable with `party_name`/`party_phone` and a CHECK that one of them is set. Created ACCEPTED: capacity reserved through the same `reserve()` helper as accept; OTP and tracking token issued; one `null → ACCEPTED` event. `ShipmentsService.create` split into `prepare` / `details` / `insertWithReference` / `reserve` so both paths share pricing and reference-code retry. `/pricing/quote` opened to carriers for their own trips (403 otherwise). |
| Live check-ins | Shipper `GET /trips/:id/check-ins` and the public tracking view now show the trip's check-ins from ACCEPTED (previously only after pickup), capped at `deliveredAt`. `Shipment.lastCheckIn` for list rows. |
| Code lock | `otp_locked_until`. A single raw `UPDATE … FROM (SELECT … FOR UPDATE)` counts the wrong code and, on the 5th, sets a 30-minute lock; an expired lock restarts the count. 423 carries `lockedUntil` and `retryAfterSeconds`; the message gives the Karachi clock time. Regenerate and admin reset clear the lock. Legacy rows at 5 attempts get a lock that has already expired. Admin "locked" filters and the attention count use `otp_locked_until > now()`. |
| Notifications | New `notifications` module and table; the delivery service writes an `OTP_LOCKED` alert for the shipper (not for direct bookings). |
| Tests | 5 new e2e tests (direct booking incl. carrier quote, check-ins on tracking, 30-min lock + alert + expiry, regenerate lifts the lock, notification ownership); the old 5-attempt test was replaced. Some tests pre-seed attempts to stay under the deliver throttle (20/min). |

## Carrier dues and payments (branch `feature/carrier-payments`)

Contract §7. Migration `20261208090000_carrier_payments` (additive; also widens the `admin_actions.target_type` CHECK).

| Item | What |
|---|---|
| Model | Freight is settled between carrier and shipper; the carrier owes the platform the commission on delivered loads. Dues are derived (`commission − verified payments`), never stored. |
| Carrier | `GET /payments/summary`, `POST /payments` (multipart, screenshot signature-checked like delivery photos, ≤ 1 MB, transaction ID unique among live payments via a partial unique index), own screenshot. |
| Admin | `GET /admin/dues` (one raw SQL over users × delivered commission × payments, with totals), `GET /admin/payments` (queue, oldest pending first), screenshot, verify/reject. Review is conditional on PENDING and writes the audit row and the carrier notification in one transaction. Overview: `attention.pendingPayments`, `totals.collectedPaisa/outstandingPaisa`. |
| Config | `PAYMENT_ACCOUNT_TITLE`, `PAYMENT_EASYPAISA_NUMBER`, `PAYMENT_JAZZCASH_NUMBER` (optional). |
| Tests | 2 new e2e tests (carrier summary, submit, validation, duplicate TID, screenshot ownership; admin dues, queue search, verify, double review 409, reject reason, carrier alerts, resubmitting a rejected TID, audit, overview). |

## Production readiness (branch `feature/production-readiness`)

Contract §8. Migration `20261223090000_production_readiness` (additive).

| Item | What |
|---|---|
| Alerts | Every booking and trip change tells the other side, in the same transaction, with an in-app link. |
| Accounts | Password recovery through an admin queue (24-hour one-time link, only its hash stored), login lock per number, limits per signed-in user. |
| Trust | Reviews with running totals on `users`, public profile, carrier verification with admin-only photos. |
| Demand | Route alerts matched when a trip is posted; anonymous totals for carriers. |
| Control | Carrier cancels one booking with a reason, trip editing with locks, freight record. |
| Housekeeping | Start-up and hourly: expires dead requests, closes empty past trips, reminds about unstarted ones, prunes old rows. |
| Tests | e2e 34 (`app`) + 22 (`production`), unit 24. |
