# WapsiLoad — API Documentation (planned)

- Base path: **`/api`** (served same-origin through the Vercel rewrite; Render serves the same paths directly).
- Format: JSON (`application/json`), except the delivery upload (`multipart/form-data`) and the photo download (image bytes).
- Auth: httpOnly cookies `access_token` (15 min) and `refresh_token` (7 days, `path=/api/auth`). Mutating requests must send header `X-Requested-With: wapsiload`.
- Money in responses: integer **paisa** fields (`…Paisa`); the frontend formats PKR. Weights: integer kg. Dates: `YYYY-MM-DD` for trip dates, ISO-8601 UTC for timestamps.
- Pagination (list endpoints): `?page=1&pageSize=20` (max 50) → `{ items, page, pageSize, total }`.
- Error envelope: see [SYSTEM_ARCHITECTURE.md §7](SYSTEM_ARCHITECTURE.md). Common codes: `VALIDATION_FAILED` 400, `UNAUTHENTICATED` / `TOKEN_EXPIRED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `ALREADY_EXISTS` / `INVALID_STATE` / `CAPACITY_EXCEEDED` 409, `TOO_MANY_REQUESTS` 429, `INTERNAL_ERROR` 500.
- Interactive docs (generated): `GET /api/docs` (Swagger UI; disabled in production unless `ENABLE_SWAGGER=true`).

Legend — **Auth**: `Public`, `Any` (any logged-in user), `Shipper`, `Carrier`, `Admin`.

---

## 1. Health

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness + DB ping (Render health check, demo warm-up) |

Response 200: `{ "status": "ok", "db": "up", "version": "1.0.0", "uptimeSec": 123 }` · 503 if DB unreachable.

---

## 2. Auth (`auth` module)

| Method | Path | Auth | Body / Params | Response | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | Public | `{ fullName, phone, password, role: "SHIPPER"\|"CARRIER", email?, businessName?, homeCityId? }` | 201 `{ user }` + sets cookies | 400 validation; 409 `ALREADY_EXISTS` (phone/email); 429 |
| POST | `/auth/login` | Public | `{ phone, password }` | 200 `{ user }` + cookies | 401 `INVALID_CREDENTIALS`; 403 `ACCOUNT_DISABLED`; 429 |
| POST | `/auth/refresh` | Public (refresh cookie) | — | 200 `{ user }` + rotated cookies | 401 `INVALID_REFRESH` (also revokes family on reuse) |
| POST | `/auth/logout` | Any | — | 204, cookies cleared, refresh token revoked | — |
| GET | `/auth/me` | Any | — | 200 `{ user }` | 401 |

Validation: `phone` accepts `03XXXXXXXXX` or `+923XXXXXXXXX` (normalised to `+923…`); `password` 8–72 chars, ≥ 1 letter and ≥ 1 digit; `fullName` 2–100.
`user` shape: `{ id, role, fullName, phone, email, businessName, homeCity, ratingAvg, ratingCount, createdAt }`.
Rate limit: 10 requests/min/IP on register/login.

---

## 3. Users (`users` module)

| Method | Path | Auth | Body / Params | Response | Errors |
|---|---|---|---|---|---|
| PATCH | `/users/me` | Any | `{ fullName?, email?, businessName?, homeCityId? }` | 200 `{ user }` | 400; 409 email taken |
| PATCH | `/users/me/password` | Any | `{ currentPassword, newPassword }` | 204 (all other sessions revoked) | 400; 401 `INVALID_CREDENTIALS` |
| GET | `/users/:id/profile` | Any | `id` uuid | 200 `{ id, fullName, role, businessName, ratingAvg, ratingCount, completedCount, memberSince, trucksVerified? }` (no phone) | 404 |
| GET | `/users/:id/ratings` | Any | pagination | 200 paged `{ stars, comment, raterName, createdAt }` | 404 |

---

## 4. Cities (`cities` module)

| Method | Path | Auth | Params | Response |
|---|---|---|---|---|
| GET | `/cities` | Public | — | 200 `[{ id, name, nameUr, slug, province, latitude, longitude }]` (cacheable, `Cache-Control: public, max-age=86400`) |
| GET | `/cities/nearest` | Any | `lat`, `lng` | 200 `{ city, distanceKm }` — used for geolocation check-ins; 400 if outside Pakistan bbox |

---

## 5. Trucks (`trucks` module) — Carrier only

| Method | Path | Body / Params | Response | Errors |
|---|---|---|---|---|
| GET | `/trucks` | `?includeArchived=false` | 200 `[truck]` | — |
| POST | `/trucks` | `{ registrationNo, truckType, payloadKg, nickname? }` | 201 `truck` | 400; 409 reg. no. exists |
| PATCH | `/trucks/:id` | `{ nickname?, payloadKg?, truckType? }` | 200 `truck` | 403 not owner; 404; 409 payload below an active trip's capacity |
| POST | `/trucks/:id/archive` | — | 200 `truck` | 409 `INVALID_STATE` (active trip) |

`truck`: `{ id, registrationNo, truckType, payloadKg, nickname, isVerified, archivedAt, createdAt }`.

---

## 6. Pricing (`pricing` module)

| Method | Path | Auth | Params | Response | Errors |
|---|---|---|---|---|---|
| GET | `/pricing/suggest-rate` | Carrier | `truckId`, `stopCityIds` (comma list, ordered) | 200 `{ distanceKm, suggestedRatePerKgPaisa, rangePaisa: { min, max }, basis: "FORMULA" \| "MARKET_BLEND", marketSampleSize }` | 400 invalid stops; 404 truck |
| GET | `/pricing/quote` | Shipper | `tripId`, `pickupCityId`, `dropCityId`, `weightKg` | 200 `{ distanceKm, ratePerKgPaisa, freightPaisa, fullTruckEstimatePaisa, fullTruckType, savingPaisa, isEstimate: true }` | 400 cities not in order on route; 404; 409 `CAPACITY_EXCEEDED` |

Quote values are informational; the authoritative snapshot is computed again when the shipment is created.

---

## 7. Trips (`trips` module)

| Method | Path | Auth | Body / Params | Response | Errors |
|---|---|---|---|---|---|
| POST | `/trips` | Carrier | `{ truckId, stopCityIds: number[] (2–8, ordered, unique), departureDate, capacityKg, ratePerKgPaisa, driverName?, driverPhone?, notes? }` | 201 `tripDetail` | 400 (date in past, capacity > payload, duplicate stops); 403 truck not owned; 409 truck archived |
| GET | `/trips/mine` | Carrier | `?status=OPEN,IN_PROGRESS&page` | 200 paged `tripSummary` (with load: `{ capacityKg, bookedKg, pendingKg, freeKg }`) | — |
| GET | `/trips/:id` | Any | — | 200 `tripDetail`. Shippers see public fields only; owner carrier sees everything | 404 (also for non-owner on non-OPEN trips) |
| PATCH | `/trips/:id` | Carrier (owner) | `{ ratePerKgPaisa?, capacityKg?, notes?, driverName?, driverPhone?, departureDate?, stopCityIds? }` — date/stops only while no shipment is ACCEPTED | 200 `tripDetail` | 403; 409 `INVALID_STATE`; 409 `CAPACITY_BELOW_BOOKED` |
| POST | `/trips/:id/start` | Carrier (owner) | — | 200 `tripDetail`; pending requests → `EXPIRED` | 409 not OPEN |
| POST | `/trips/:id/complete` | Carrier (owner) | — | 200 | 409 undelivered shipments remain |
| POST | `/trips/:id/cancel` | Carrier (owner) | `{ reason }` (5–200 chars) | 200; requested → EXPIRED, accepted → CANCELLED, kg released | 409 a shipment is already picked up |
| GET | `/trips/:id/shipments` | Carrier (owner) | `?status=REQUESTED` | 200 `[shipmentForCarrier]` incl. shipper profile summary (rating, completed count); phone only when ACCEPTED+ | 403; 404 |

`tripDetail`: `{ id, status, departureDate, stops: [{ id, seq, city }], truck: { truckType, payloadKg, registrationNo (masked for non-owners: "LES-•••7"), isVerified }, carrier: { id, fullName, ratingAvg, ratingCount, completedCount }, capacityKg, bookedKg, freeKg, pendingKg (owner only), ratePerKgPaisa, notes, createdAt }`.

---

## 8. Search (`search` module) — Shipper

| Method | Path | Params | Response | Errors |
|---|---|---|---|---|
| GET | `/search/trips` | `originCityId`, `destinationCityId`, `date` (YYYY-MM-DD), `weightKg` (1–60000), `flexDays` (0–7, default 2), `sort` (`price`\|`date`\|`rating`), pagination | 200 paged `[{ trip: tripDetail, pickupStopId, dropStopId, quote: { distanceKm, freightPaisa, fullTruckEstimatePaisa, savingPaisa } }]` | 400 same origin/destination, past date |

Matching rules: both cities on route with pickup seq < drop seq; trip `OPEN`; departure within `date ± flexDays` and ≥ today; free kg ≥ weight.

---

## 9. Shipments (`shipments` module)

| Method | Path | Auth | Body / Params | Response | Errors |
|---|---|---|---|---|---|
| POST | `/shipments` | Shipper | `{ tripId, pickupCityId, dropCityId, weightKg, goodsCategory, goodsDescription, pickupAddress, dropAddress, receiverName, receiverPhone, notes? }` | 201 `shipmentDetail` (status `REQUESTED`) | 400; 404 trip; 409 `INVALID_STATE` (trip not OPEN), `CAPACITY_EXCEEDED`, `ALREADY_EXISTS` (active request on this trip) |
| GET | `/shipments/mine` | Shipper | `?status=…&page` | 200 paged `shipmentSummary` | — |
| GET | `/shipments/:id` | Shipper (owner) or Carrier (trip owner) | — | 200 `shipmentDetail` — shipper view includes `otpCode` and `trackingUrl`; carrier view never includes OTP | 403; 404 |
| POST | `/shipments/:id/accept` | Carrier (trip owner) | — | 200 `shipmentDetail`; reserves kg atomically; generates OTP + tracking token | 409 `CAPACITY_EXCEEDED` (`details.availableKg`), `INVALID_STATE` |
| POST | `/shipments/:id/reject` | Carrier (trip owner) | `{ reason? }` | 200 | 409 `INVALID_STATE` |
| POST | `/shipments/:id/cancel` | Shipper (owner) | `{ reason? }` | 200; releases kg if ACCEPTED | 409 picked up already |
| POST | `/shipments/:id/pickup` | Carrier (trip owner) | — | 200 status `PICKED_UP` | 409 not ACCEPTED |
| POST | `/shipments/:id/in-transit` | Carrier (trip owner) | — | 200 status `IN_TRANSIT` | 409 not PICKED_UP |
| GET | `/shipments/:id/events` | Party to shipment | — | 200 `[{ fromStatus, toStatus, actorRole, note, createdAt }]` | 403 |

`shipmentDetail`: `{ id, referenceCode, status, trip: { id, departureDate, stops, truck }, pickupStop, dropStop, weightKg, goodsCategory, goodsDescription, pickupAddress, dropAddress, receiverName, receiverPhone, notes, pricing: { distanceKm, ratePerKgPaisa, freightPaisa, commissionPaisa*, carrierPayoutPaisa*, fullTruckEstimatePaisa, savingPaisa }, counterparty: { id, fullName, ratingAvg, phone (ACCEPTED+ only) }, otpCode (shipper only), trackingUrl (shipper only, ACCEPTED+), hasDeliveryProof, myRating, timestamps }`. (*commission/payout shown to carrier; shipper sees freight.)

---

## 10. Delivery (`delivery` module)

| Method | Path | Auth | Body / Params | Response | Errors |
|---|---|---|---|---|---|
| POST | `/shipments/:id/deliver` | Carrier (trip owner) | `multipart/form-data`: `otp` (6 digits), `photo` (jpeg/png/webp ≤ 1 MB) | 200 `shipmentDetail` status `DELIVERED`; OTP cleared; trip auto-completes if last | 400 `INVALID_FILE`; 409 `INVALID_STATE`; 422 `OTP_INCORRECT` (`details.attemptsLeft`); 423 `OTP_LOCKED` |
| POST | `/shipments/:id/otp/regenerate` | Shipper (owner) | — | 200 `{ otpCode }`; resets attempts and lifts a lock | 409 not ACCEPTED/PICKED_UP/IN_TRANSIT |
| GET | `/shipments/:id/proof` | Party to shipment | — | 200 image bytes (`Cache-Control: private`) | 403; 404 |
| GET | `/tracking/:token/proof` | Public (token) | — | 200 image bytes | 404 |

OTP compared in constant time; failed attempts increment atomically; rate limit 10/min/user on this endpoint. The 5th wrong code locks delivery for 30 minutes (423 with `details.lockedUntil`, `retryAfterSeconds`) and alerts the shipper; see API_CONTRACT §6.

---

## 11. Tracking (`tracking` module)

| Method | Path | Auth | Body / Params | Response | Errors |
|---|---|---|---|---|---|
| POST | `/trips/:id/check-ins` | Carrier (trip owner) | `{ cityId, latitude?, longitude?, note? }` | 201 `checkIn`; PICKED_UP shipments on the trip → IN_TRANSIT | 409 trip not IN_PROGRESS; 400 city not valid |
| GET | `/trips/:id/check-ins` | Carrier (owner) or shipper with an accepted, moving or delivered shipment on the trip | — | 200 `[checkIn]` newest first | 403 |
| GET | `/tracking/:token` | **Public** | `token` (43 chars) | 200 `{ referenceCode, status, route: [{ city, seq, isPickup, isDrop }], timeline: [{ status, at }], checkIns: [{ city, note, at }], lastSeen, carrierFirstName, truckType, departureDate, deliveredAt, hasProof }` — no phones, OTP, addresses or prices | 404 (same response for unknown or revoked tokens) |

Public endpoint is rate-limited (60/min/IP) and sets `X-Robots-Tag: noindex`.

---

## 12. Ratings (`ratings` module)

| Method | Path | Auth | Body | Response | Errors |
|---|---|---|---|---|---|
| POST | `/shipments/:id/rating` | Shipper (owner) or Carrier (trip owner) | `{ stars: 1–5, comment? (≤ 500) }` | 201 `rating`; updates ratee's `ratingAvg/ratingCount` in the same transaction | 409 not DELIVERED; 409 `ALREADY_EXISTS` |

---

## 13. Dashboard (`dashboard` module)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/dashboard/carrier` | Carrier | `{ totalEarningsPaisa, monthEarningsPaisa, completedTrips, avgLoadFactor (0–1), pendingRequests, activeTrips, upcomingTrips: [tripSummary], earningsByMonth: [{ month: "2026-11", payoutPaisa }] (last 6) }` |
| GET | `/dashboard/shipper` | Shipper | `{ totalShipments, activeShipments, deliveredShipments, totalSpentPaisa, totalSavedPaisa, recentShipments: [shipmentSummary] }` |

---

## 14. Admin panel (built — OPT-1)

Full request/response shapes: [API_CONTRACT.md §5](API_CONTRACT.md#5-admin-panel-apiadmin-role-admin). All routes need an ADMIN session; every action takes a `reason` and is written to the `admin_actions` audit log.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/admin/overview?days=7\|30\|90` | Admin | KPIs (delivered value, commission, deliveries, new users vs previous period), all-time totals, daily series, goods/truck mix, top lanes and carriers, items needing attention, recent admin actions |
| GET | `/admin/users` | Admin | Paged list; `q`, `role`, `status` |
| GET | `/admin/users/:id` | Admin | Account, stats, recent trips/shipments, admin history |
| PATCH | `/admin/users/:id/status` | Admin | `{ isActive, reason }` suspend / reactivate |
| GET | `/admin/trips` · `/admin/trips/:id` | Admin | Paged list (`q`, `status`); detail with shipments and check-ins |
| POST | `/admin/trips/:id/cancel` | Admin | `{ reason }` cancel a trip, releasing its bookings |
| GET | `/admin/shipments` · `/admin/shipments/:id` | Admin | Paged list (`q`, `status`, `otpLocked`); detail with history and proof info |
| POST | `/admin/shipments/:id/cancel` | Admin | `{ reason }` cancel a requested/accepted shipment |
| POST | `/admin/shipments/:id/otp/reset` | Admin | `{ reason }` issue a new delivery code to the shipper (unlocks a locked delivery) |
| GET | `/admin/shipments/:id/proof` | Admin | Delivery photo |
| GET | `/admin/audit` | Admin | Paged audit log; `targetType` |

Truck verification from the original OPT-1 idea is not built: there is no trucks table (PARALLEL_WORK.md).

---

## 14b. Direct bookings and notifications (built)

Full shapes: [API_CONTRACT.md §6](API_CONTRACT.md#6-direct-bookings-live-check-ins-timed-code-lock-alerts).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/trips/:id/bookings` | Carrier (trip owner) | Book space for an off-platform customer (`partyName`, `partyPhone` + the usual load fields). Created ACCEPTED with a delivery code and tracking link the carrier passes on. |
| GET | `/pricing/quote` | Shipper, or carrier for their own trip | Price a load (the carrier's booking form uses it) |
| GET | `/notifications` | Any | Latest 30 alerts + unread count |
| POST | `/notifications/read-all` · `/notifications/:id/read` | Any (own) | Mark read; returns the refreshed inbox |

---

## 14c. Accounts, trust, route alerts and support (built)

Profile editing, password change and recovery, reviews, public profiles, carrier verification, route alerts, the support desk and the freight record. Full shapes: [API_CONTRACT.md §8](API_CONTRACT.md#8-accounts-trust-route-alerts-and-support).

---

## 15. Public vs authenticated summary

**Public:** `GET /health`, `POST /auth/register`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /cities`, `GET /tracking/:token`, `GET /tracking/:token/proof`.
**Everything else requires authentication**, with role and ownership checks as listed.
