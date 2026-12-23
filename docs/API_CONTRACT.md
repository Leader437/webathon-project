# WapsiLoad — MVP API Contract (binding)

**This file is the single source of truth for the frontend ↔ backend interface during the deadline build.** It overrides [API_DOCUMENTATION.md](API_DOCUMENTATION.md) wherever they differ. Any change must be made here first, committed and pushed, before code depends on it.

## 0. Conventions

- Base path `/api` (Nest `app.setGlobalPrefix('api')`). Backend runs on `http://localhost:3000`; frontend dev server proxies `/api` → `:3000`.
- JSON bodies and responses, camelCase keys. Dates `YYYY-MM-DD`; timestamps ISO-8601 strings (UTC). Money: integer **paisa** (`…Paisa`). Weight: integer kg. IDs: uuid strings, except `City.id` (number).
- **Auth:** one JWT in httpOnly cookie `access_token` (7 days, `SameSite=Lax`, `Secure` when `NODE_ENV=production`, `path=/`). No refresh token in MVP. Frontend sends `credentials: 'include'`.
- **CSRF header:** every `POST/PATCH/PUT/DELETE` must send `X-Requested-With: wapsiload`; otherwise 403 `FORBIDDEN`.
- Lists return plain arrays (no pagination in MVP).
- Nullable fields are always present with `null` (never omitted).

### Error envelope (every non-2xx)
```ts
interface ApiError {
  statusCode: number;
  code: ErrorCode;
  message: string;            // human readable, safe to show
  details?: Record<string, unknown>; // VALIDATION_FAILED → { fields: { [field]: string[] } }
}
type ErrorCode =
  | 'VALIDATION_FAILED'   // 400
  | 'UNAUTHENTICATED'     // 401 (missing/invalid cookie)
  | 'INVALID_CREDENTIALS' // 401
  | 'FORBIDDEN'           // 403 (wrong role / not owner / missing header)
  | 'NOT_FOUND'           // 404
  | 'ALREADY_EXISTS'      // 409
  | 'INVALID_STATE'       // 409 (transition not allowed)
  | 'CAPACITY_EXCEEDED'   // 409, details: { availableKg: number }
  | 'OTP_INCORRECT'       // 422, details: { attemptsLeft: number }
  | 'OTP_LOCKED'          // 423, details: { lockedUntil: string, retryAfterSeconds: number } (see §6)
  | 'TOO_MANY_REQUESTS'   // 429
  | 'INTERNAL_ERROR';     // 500
```

## 1. Shared types

```ts
type Role = 'SHIPPER' | 'CARRIER';
type TruckType = 'SHEHZORE' | 'MAZDA' | 'SIX_WHEELER' | 'TEN_WHEELER' | 'TRAILER_22_WHEELER';
type TripStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
type ShipmentStatus =
  | 'REQUESTED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED'
  | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED';
type GoodsCategory =
  | 'GENERAL' | 'TEXTILES' | 'FOOD_PACKAGED' | 'AGRICULTURE' | 'ELECTRONICS'
  | 'FURNITURE' | 'BUILDING_MATERIALS' | 'MACHINERY_PARTS' | 'OTHER';

interface User {
  id: string;
  role: Role;
  fullName: string;
  phone: string;               // "+923001234567"
  businessName: string | null;
  createdAt: string;
}

interface City {
  id: number;
  name: string;                // "Multan"
  nameUr: string;              // "ملتان"
  province: string;            // "PUNJAB"
  latitude: number;
  longitude: number;
}

interface TripStop {
  id: string;                  // trip_stops.id
  seq: number;                 // 0 = origin
  city: City;
}

interface CarrierSummary {
  id: string;
  fullName: string;
  businessName: string | null;
  completedTrips: number;
}

interface Trip {
  id: string;
  status: TripStatus;
  departureDate: string;       // "2026-12-10"
  stops: TripStop[];           // ordered by seq
  truckType: TruckType;
  truckRegNo: string;          // owner: full "LES-1234"; others: masked "LES-••34"
  capacityKg: number;
  bookedKg: number;
  pendingKg: number;           // sum of REQUESTED weights; 0 for non-owners
  freeKg: number;              // capacityKg - bookedKg
  ratePerKgPaisa: number;
  driverName: string | null;   // null for non-owners
  driverPhone: string | null;  // null for non-owners
  notes: string | null;
  carrier: CarrierSummary;
  createdAt: string;
}

interface Quote {
  distanceKm: number;
  weightKg: number;
  ratePerKgPaisa: number;
  freightPaisa: number;              // weightKg * ratePerKgPaisa
  fullTruckType: TruckType;          // smallest type whose default payload >= weightKg
  fullTruckEstimatePaisa: number;
  savingPaisa: number;               // max(0, fullTruckEstimate - freight)
}

interface SearchResult {
  trip: Trip;
  pickupStopId: string;
  dropStopId: string;
  quote: Quote;
}

interface PartySummary {
  id: string;
  fullName: string;
  businessName: string | null;
  phone: string | null;        // null until shipment is ACCEPTED or later
}

interface Shipment {
  id: string;
  referenceCode: string;       // "WL-7K2Q9M"
  status: ShipmentStatus;
  trip: {
    id: string;
    status: TripStatus;
    departureDate: string;
    stops: TripStop[];
    truckType: TruckType;
    truckRegNo: string;
  };
  pickupStop: TripStop;
  dropStop: TripStop;
  weightKg: number;
  goodsCategory: GoodsCategory;
  goodsDescription: string;
  pickupAddress: string;
  dropAddress: string;
  receiverName: string;
  receiverPhone: string;
  notes: string | null;
  pricing: {
    distanceKm: number;
    ratePerKgPaisa: number;
    freightPaisa: number;
    commissionPaisa: number;
    carrierPayoutPaisa: number;
    fullTruckEstimatePaisa: number;
    savingPaisa: number;
  };
  shipper: PartySummary;
  carrier: PartySummary;
  otpCode: string | null;        // ONLY for the shipper, only ACCEPTED/PICKED_UP/IN_TRANSIT; else null
  trackingToken: string | null;  // shipper and carrier, set on acceptance
  hasDeliveryProof: boolean;
  statusReason: string | null;   // rejection / cancellation reason
  createdAt: string;             // = requested at
  acceptedAt: string | null;
  pickedUpAt: string | null;
  inTransitAt: string | null;
  deliveredAt: string | null;
  closedAt: string | null;       // rejected / cancelled / expired
}

interface CheckIn {
  id: string;
  city: City;
  note: string | null;
  createdAt: string;
}
```

## 2. Endpoints

`Auth` column: P = public, A = any logged-in, S = shipper, C = carrier. "owner" = carrier who posted the trip / shipper who created the shipment.

### Health & auth
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| GET | `/health` | P | — | `{ status: 'ok', db: 'up' }` |
| POST | `/auth/register` | P | `{ fullName, phone, password, role: Role, businessName?: string }` | 201 `{ user: User }` + cookie |
| POST | `/auth/login` | P | `{ phone, password }` | 200 `{ user: User }` + cookie |
| POST | `/auth/logout` | A | — | 204, cookie cleared |
| GET | `/auth/me` | A | — | 200 `{ user: User }` |

Validation: `phone` accepts `03XXXXXXXXX` or `+923XXXXXXXXX`, stored/returned as `+923XXXXXXXXX`. `password` 8–72 chars, ≥ 1 letter and ≥ 1 digit. `fullName` 2–100. Duplicate phone → 409 `ALREADY_EXISTS`.

### Cities & pricing
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| GET | `/cities` | P | — | `City[]` sorted by name |
| GET | `/pricing/suggest-rate` | C | query `truckType`, `stopCityIds` (comma list, ordered, ≥ 2) | `{ distanceKm: number, suggestedRatePerKgPaisa: number, minPaisa: number, maxPaisa: number }` |
| GET | `/pricing/quote` | S, or C for own trip (403 otherwise) | query `tripId`, `pickupCityId`, `dropCityId`, `weightKg` | `Quote` (400 if cities not in order on route) |

### Trips (carrier)
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| POST | `/trips` | C | `{ truckType, truckRegNo, capacityKg, stopCityIds: number[], departureDate, ratePerKgPaisa, driverName?, driverPhone?, notes? }` | 201 `Trip` |
| GET | `/trips/mine` | C | query `status?` (comma list of TripStatus) | `Trip[]` newest departure first |
| GET | `/trips/:id` | A | — | `Trip` (owner view or public view) |
| POST | `/trips/:id/start` | C owner | — | `Trip` (OPEN → IN_PROGRESS; REQUESTED shipments → EXPIRED) |
| POST | `/trips/:id/complete` | C owner | — | `Trip` (409 `INVALID_STATE` if ACCEPTED/PICKED_UP/IN_TRANSIT shipments remain) |
| POST | `/trips/:id/cancel` | C owner | `{ reason: string }` | `Trip` (409 if any shipment PICKED_UP or later; REQUESTED → EXPIRED, ACCEPTED → CANCELLED, kg released) |
| GET | `/trips/:id/shipments` | C owner | query `status?` (comma list) | `Shipment[]` |
| POST | `/trips/:id/check-ins` | C owner | `{ cityId: number, note?: string }` | 201 `CheckIn` (trip must be IN_PROGRESS; PICKED_UP shipments → IN_TRANSIT) |
| GET | `/trips/:id/check-ins` | C owner or S with an ACCEPTED/PICKED_UP/IN_TRANSIT/DELIVERED shipment on the trip | — | `CheckIn[]` newest first |

Trip validation: `stopCityIds` 2–8 unique ids; `departureDate` ≥ today (Asia/Karachi); `capacityKg` 100–60000; `ratePerKgPaisa` 100–100000; `truckRegNo` 3–20 chars `[A-Za-z0-9- ]` (stored upper-case).

### Search (shipper)
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| GET | `/search/trips` | S | query `originCityId`, `destinationCityId`, `date`, `weightKg`, `flexDays?` (0–7, default 2), `sort?` (`price` \| `date`, default `price`) | `SearchResult[]` |

Match rule: both cities are stops with pickup `seq` < drop `seq`; trip `OPEN`; `departureDate` within `date ± flexDays` and ≥ today; `freeKg ≥ weightKg`.

### Shipments
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| POST | `/shipments` | S | `{ tripId, pickupCityId, dropCityId, weightKg, goodsCategory, goodsDescription, pickupAddress, dropAddress, receiverName, receiverPhone, notes? }` | 201 `Shipment` (REQUESTED) |
| GET | `/shipments/mine` | S | query `status?` | `Shipment[]` newest first |
| GET | `/shipments/:id` | S owner or C owner | — | `Shipment` |
| POST | `/shipments/:id/accept` | C owner | — | `Shipment` (ACCEPTED; reserves kg atomically; sets `otpCode`, `trackingToken`) |
| POST | `/shipments/:id/reject` | C owner | `{ reason?: string }` | `Shipment` |
| POST | `/shipments/:id/cancel` | S owner | `{ reason?: string }` | `Shipment` (from REQUESTED/ACCEPTED; releases kg if ACCEPTED) |
| POST | `/shipments/:id/pickup` | C owner | — | `Shipment` (ACCEPTED → PICKED_UP) |
| POST | `/shipments/:id/in-transit` | C owner | — | `Shipment` (PICKED_UP → IN_TRANSIT) |
| POST | `/shipments/:id/deliver` | C owner | `multipart/form-data`: `otp` (6 digits), `photo` (image/jpeg\|png\|webp, ≤ 1 MB) | `Shipment` (PICKED_UP/IN_TRANSIT → DELIVERED; trip auto-completes if nothing left) |
| GET | `/shipments/:id/proof` | S owner or C owner | — | image bytes |

Shipment create validation: weight 1 – trip `freeKg`; text fields 2–200 chars; `receiverPhone` same phone rule; one active (REQUESTED/ACCEPTED) shipment per shipper per trip (409 `ALREADY_EXISTS`); trip must be OPEN (409 `INVALID_STATE`); weight > freeKg → 409 `CAPACITY_EXCEEDED`.
Deliver: wrong OTP → 422 `OTP_INCORRECT` with `attemptsLeft`; the 5th wrong code → 423 `OTP_LOCKED` and a 30-minute lock (see §6).

### Public tracking
| Method | Path | Auth | 2xx response |
|---|---|---|---|
| GET | `/tracking/:token` | P | `TrackingView` (404 `NOT_FOUND` for unknown token) |
| GET | `/tracking/:token/proof` | P | image bytes (404 if none) |

```ts
interface TrackingView {
  referenceCode: string;
  status: ShipmentStatus;
  route: { city: City; seq: number; isPickup: boolean; isDrop: boolean }[];
  timeline: { status: ShipmentStatus; at: string }[];   // oldest first
  checkIns: { city: City; note: string | null; at: string }[]; // newest first; the trip's check-ins once ACCEPTED, up to deliveredAt
  carrierFirstName: string;
  truckType: TruckType;
  departureDate: string;
  deliveredAt: string | null;
  hasProof: boolean;
}
```
Never includes phone numbers, OTP, addresses or prices.

### Dashboards
| Method | Path | Auth | 2xx response |
|---|---|---|---|
| GET | `/dashboard/carrier` | C | `{ totalEarningsPaisa, monthEarningsPaisa, completedTrips, avgLoadFactor /* 0..1 */, pendingRequests, activeTrips, upcomingTrips: Trip[], earningsByMonth: { month: string /* "2026-12" */, payoutPaisa: number }[] /* last 6 months, oldest first */ }` |
| GET | `/dashboard/shipper` | S | `{ totalShipments, activeShipments, deliveredShipments, totalSpentPaisa, totalSavedPaisa, recentShipments: Shipment[] /* max 5 */ }` |

Earnings = Σ `carrierPayoutPaisa` of DELIVERED shipments. Load factor per completed trip = Σ delivered kg ÷ capacityKg. Spent/saved = Σ over DELIVERED shipments.

## 3. Pricing constants (backend; estimates, labelled as such in UI)

| TruckType | Default payload kg | Full-truck estimate per km (PKR) |
|---|---|---|
| SHEHZORE | 1,500 | 70 |
| MAZDA | 5,000 | 110 |
| SIX_WHEELER | 10,000 | 160 |
| TEN_WHEELER | 18,000 | 220 |
| TRAILER_22_WHEELER | 35,000 | 300 |

- Distance = Σ over consecutive stops of haversine km × 1.2, rounded to integer km.
- Full-truck estimate = distanceKm × per-km rate of the smallest type with payload ≥ weightKg (use TRAILER if heavier).
- Suggested rate per kg = (distanceKm × per-km rate of the trip's truckType ÷ that type's default payload) × 0.6, in paisa, rounded to nearest 50 paisa; min = 0.8 × suggested, max = 1.2 × suggested.
- Commission = round(freight × 500 / 10000); payout = freight − commission.

## 4. Additive endpoints (post-MVP, backend)

Added after the deadline build. **Nothing above changed shape**; these are new endpoints and new optional fields only, so existing frontend code keeps working.

### New optional fields on existing shapes
- `User` also has `email: string | null` and `homeCityId: number | null`.
- Error envelope also has `requestId: string | null`, matching the `X-Request-Id` response header (quote it when reporting a bug).
- `POST /trips/:id/check-ins` also accepts optional `latitude` (23–38) and `longitude` (60–78).
- New error code `CAPACITY_BELOW_BOOKED` (409, `details: { bookedKg }`).

### New endpoints
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| PATCH | `/users/me` | A | `{ fullName?, businessName?, email?, homeCityId? }` (`""`/`null` clears optional fields) | `{ user: User }` (409 `ALREADY_EXISTS` if email taken) |
| PATCH | `/users/me/password` | A | `{ currentPassword, newPassword }` | 204; every **other** session is signed out, this one gets a fresh cookie (401 `INVALID_CREDENTIALS` if current password wrong) |
| GET | `/users/:id/profile` | A | — | `{ id, fullName, role, businessName, completedCount, memberSince }` (no phone/email; `completedCount` = completed trips for carriers, delivered shipments for shippers) |
| GET | `/cities/nearest` | A | query `lat`, `lng` | `{ city: City, distanceKm: number }` (400 outside Pakistan) |
| PATCH | `/trips/:id` | C owner | `{ capacityKg?, ratePerKgPaisa?, departureDate?, stopCityIds?, driverName?, driverPhone?, notes? }` | `Trip`. Trip must be OPEN. Rate changes affect new requests only. `departureDate` only before any acceptance; `stopCityIds` only before any request (409 `INVALID_STATE`). `capacityKg` ≥ booked (409 `CAPACITY_BELOW_BOOKED`). |
| GET | `/shipments/:id/events` | S owner or C owner | — | `{ fromStatus: ShipmentStatus \| null, toStatus: ShipmentStatus, actorRole: Role \| null, note: string \| null, createdAt: string }[]` oldest first |
| POST | `/shipments/:id/otp/regenerate` | S owner | — | `{ otpCode: string }`; resets failed attempts, lifts an `OTP_LOCKED` lock at once. 409 unless ACCEPTED/PICKED_UP/IN_TRANSIT |

### API docs
Interactive Swagger UI at `/api/docs` (JSON at `/api/docs-json`), on by default outside production; set `ENABLE_SWAGGER=true` to enable it in production.

## 5. Admin panel (`/api/admin/*`, role ADMIN)

Master admin panel for running the business. Additive: no existing shape changed. Every route requires an ADMIN session (401 when logged out, 403 for shippers/carriers). Registration can never create an admin; admin accounts come from the seed (`ADMIN_PHONE`, `ADMIN_PASSWORD`, see ENVIRONMENT_VARIABLES.md). An admin's `/auth/me` returns `role: "ADMIN"`; the frontend sends admins to `/admin` instead of `/app`.

Admins see full, unmasked data (phones, plates, addresses) **except** delivery codes and password hashes, which are never returned.

### Lists
All lists take `page` (1-based, default 1), `pageSize` (1–100, default 20) and optional `q` (free text, 1–60 chars) and return `Page<T> = { items: T[], total: number, page: number, pageSize: number }`, newest first. `q` also matches mobile numbers typed as `0300 1234567`.

| Method | Path | Filters | Item |
|---|---|---|---|
| GET | `/admin/users` | `role` SHIPPER\|CARRIER\|ADMIN, `status` active\|suspended; `q` = name, business, email, mobile | `AdminUser` |
| GET | `/admin/trips` | `status` TripStatus; `q` = plate, carrier name/business/mobile, any stop city | `AdminTrip` |
| GET | `/admin/shipments` | `status` ShipmentStatus, `otpLocked` true\|false (lock still running); `q` = reference, receiver, shipper or direct-booking customer, carrier, plate, mobile | `AdminShipment` |
| GET | `/admin/audit` | `targetType` USER\|TRIP\|SHIPMENT | `AdminAction` |

### Detail and dashboard
| Method | Path | 2xx response |
|---|---|---|
| GET | `/admin/overview?days=7\|30\|90` (default 30) | `AdminOverview` (below) |
| GET | `/admin/users/:id` | `AdminUser & { stats: { tripsByStatus, shipmentsByStatus, earnedPaisa, spentPaisa }, recentTrips: AdminTrip[] (5), recentShipments: AdminShipment[] (5), actions: AdminAction[] }` |
| GET | `/admin/trips/:id` | `AdminTrip & { checkIns: { id, city, note, createdAt }[], shipments: AdminShipment[], actions: AdminAction[] }` |
| GET | `/admin/shipments/:id` | `AdminShipment & { goodsDescription, pickupAddress, dropAddress, receiverName, receiverPhone, notes, statusReason, distanceKm, ratePerKgPaisa, commissionBps, fullTruckEstimatePaisa, trackingToken, acceptedAt, pickedUpAt, inTransitAt, closedAt, proof: { uploadedAt, sizeBytes, mimeType } \| null, events: { fromStatus, toStatus, note, createdAt, actor: { id, fullName, role } \| null }[], actions: AdminAction[] }` |
| GET | `/admin/shipments/:id/proof` | image bytes (404 when there is no photo) |

### Actions
Every action requires `{ reason: string }` (3–300 chars), writes one `admin_actions` row in the same transaction, and returns the refreshed detail object.

| Method | Path | Request | Effect / errors |
|---|---|---|---|
| PATCH | `/admin/users/:id/status` | `{ isActive: boolean, reason }` | Suspend or reactivate. A suspended user's next request returns 401 and login fails with `INVALID_CREDENTIALS`. 403 for your own account or another admin; 409 `INVALID_STATE` if already in that state. |
| POST | `/admin/trips/:id/cancel` | `{ reason }` | Same rules as the carrier's cancel: pending requests → EXPIRED, accepted → CANCELLED, `bookedKg` → 0. 409 if goods were already picked up or the trip is closed. |
| POST | `/admin/shipments/:id/cancel` | `{ reason }` | REQUESTED/ACCEPTED → CANCELLED; accepted kg released. `statusReason` = "Cancelled by WapsiLoad support: …". 409 otherwise. |
| POST | `/admin/shipments/:id/otp/reset` | `{ reason }` | New delivery code, failed attempts → 0, lock lifted. The shipper sees the new code; the admin never does. 409 unless ACCEPTED/PICKED_UP/IN_TRANSIT. |

### Shapes
```ts
type Party = { id: string; fullName: string; phone: string; businessName: string | null; isActive: boolean }
type CityRef = { id: number; name: string }

type AdminUser = { id; role: Role; fullName; phone; email: string | null; businessName: string | null;
  homeCity: CityRef | null; isActive: boolean; createdAt: string; tripsCount: number; shipmentsCount: number }

type AdminTrip = { id; status: TripStatus; truckType; truckRegNo /* unmasked */; departureDate: 'YYYY-MM-DD';
  capacityKg; bookedKg; ratePerKgPaisa; driverName; driverPhone; cancelReason; route: CityRef[];
  carrier: Party; shipmentsCount; createdAt; startedAt; completedAt; cancelledAt }

type AdminShipment = { id; referenceCode; status: ShipmentStatus; weightKg; goodsCategory; freightPaisa;
  commissionPaisa; carrierPayoutPaisa; otpFailedAttempts; otpLocked: boolean /* lock still running */;
  otpLockedUntil: string | null; bookedByCarrier: boolean; pickupCity: CityRef;
  dropCity: CityRef; shipper: Party /* direct booking: id null, customer name and phone, isActive true */; carrier: Party; tripId; truckRegNo; departureDate; createdAt; deliveredAt }

type AdminAction = { id; action: 'USER_SUSPENDED' | 'USER_REACTIVATED' | 'TRIP_CANCELLED' | 'SHIPMENT_CANCELLED' | 'SHIPMENT_OTP_RESET';
  targetType: 'USER' | 'TRIP' | 'SHIPMENT'; targetId: string; targetLabel: string | null /* name, "PLATE · A → B" or reference */;
  reason: string | null; createdAt: string; admin: { id; fullName } | null }

type AdminOverview = {
  range: { days: 7 | 30 | 90; from: 'YYYY-MM-DD'; to: 'YYYY-MM-DD' }            // Asia/Karachi calendar days
  kpis: { gmvPaisa; commissionPaisa; carrierPayoutPaisa; deliveredShipments; deliveredKg;   // delivered in range
          newShipments; newUsers;                                                     // created in range
          previous: { gmvPaisa; commissionPaisa; deliveredShipments; newShipments; newUsers } } // the range before
  totals: { users: { total; shippers; carriers; admins; suspended };
            trips: Record<TripStatus | 'total', number>; shipments: Record<ShipmentStatus | 'total', number>;
            allTimeGmvPaisa; allTimeCommissionPaisa; pipelinePaisa /* freight of ACCEPTED/PICKED_UP/IN_TRANSIT */ }
  capacity: { liveCapacityKg; liveBookedKg }                                          // OPEN + IN_PROGRESS trips
  series: { date; newShipments; delivered; gmvPaisa; commissionPaisa; newUsers }[]   // one per day, zero-filled
  goodsMix: { category; shipments; weightKg }[]     // excludes rejected/cancelled/expired
  truckMix: { truckType; trips }[]                  // excludes cancelled trips
  topRoutes: { from; to; shipments; weightKg; gmvPaisa }[]          // top 5 pickup → drop lanes
  topCarriers: { id; fullName; businessName; delivered; payoutPaisa }[] // top 5 by payout
  attention: { otpLocked; staleRequests /* REQUESTED > 48 h */; overdueTrips /* OPEN past departure */ }
  recentActions: AdminAction[]                      // latest 6
}
```

## 6. Direct bookings, live check-ins, timed code lock, alerts

Additive, like §4 and §5: existing shapes only gain fields.

### Direct bookings (carrier books space for their own customer)
| Method | Path | Auth | Request | 2xx response |
|---|---|---|---|---|
| POST | `/trips/:id/bookings` | C owner | `{ partyName (2–100), partyPhone, pickupCityId, dropCityId, weightKg, goodsCategory, goodsDescription, pickupAddress, dropAddress, receiverName, receiverPhone, notes? }` | 201 `Shipment`, already **ACCEPTED** |

The customer needs no account. The booking is priced at the trip's rate like any other, reserves kg atomically (409 `CAPACITY_EXCEEDED`), and needs an OPEN trip (409 `INVALID_STATE`). Its one event is `null → ACCEPTED` with note "Booked by the carrier for {partyName}". Pickup, delivery code and proof work as usual.

### Changes to `Shipment` and `PartySummary`
```ts
interface PartySummary { id: string | null; /* null only for a direct booking's customer */ ... }
interface Shipment {
  // ...existing fields
  bookedByCarrier: boolean;               // direct booking
  deliveryLockedUntil: string | null;     // set while a code lock is running
  lastCheckIn: { city: City; note: string | null; createdAt: string } | null; // trip's latest, while ACCEPTED/PICKED_UP/IN_TRANSIT
}
```
- Direct booking: `shipper = { id: null, fullName: partyName, businessName: null, phone: partyPhone for the carrier }`.
- `otpCode` is also returned to the **carrier** for a direct booking (they pass it to their customer), with the same status rule.

### Timed delivery-code lock
- The 5th wrong code locks delivery for **30 minutes** and returns 423 `OTP_LOCKED`, `details: { lockedUntil, retryAfterSeconds }`. The message names the Karachi clock time.
- While locked, every deliver attempt returns the same 423 (the code is not checked).
- When the lock runs out the driver gets a fresh 5 tries; the count restarts at the next wrong code.
- A regenerated code (shipper) or an admin code reset lifts the lock at once. A direct booking has no shipper, so its lock runs out or support resets it.
- The shipper is alerted (notification kind `OTP_LOCKED`); direct bookings send no alert.

### Notifications
| Method | Path | Auth | 2xx response |
|---|---|---|---|
| GET | `/notifications` | A | `{ unreadCount: number, items: AppNotification[] }` (latest 30) |
| POST | `/notifications/read-all` | A | 200, the refreshed inbox (same shape as GET) |
| POST | `/notifications/:id/read` | A, own notification (404 otherwise) | 200, the refreshed inbox |

```ts
interface AppNotification { id: string; kind: 'OTP_LOCKED'; title: string; body: string;
  shipmentId: string | null; read: boolean; createdAt: string }
```
The frontend polls `/notifications` every 30 s.

### Cities
51 more cities across all provinces, GB and AJK (76 in total), added by migration `20261207090000_more_cities_direct_bookings_otp_lockout`.

## 7. Carrier dues and payments

Carriers and shippers settle freight between themselves. A carrier owes the platform the **commission** (`commissionPaisa`, `PLATFORM_COMMISSION_BPS`) on each of their DELIVERED shipments, and pays it by Easypaisa or JazzCash. An admin checks the screenshot and verifies or rejects the payment.

`balance = sum(commission of delivered loads) − sum(VERIFIED payments)`; PENDING payments are shown apart and do not reduce it.

### Carrier (role CARRIER)
| Method | Path | Request | 2xx response |
|---|---|---|---|
| GET | `/payments/summary` | — | `{ owedPaisa, paidPaisa, pendingPaisa, balancePaisa, deliveredShipments, commissionBps, payTo: { accountTitle, easypaisa, jazzcash } (strings or null), payments: CarrierPayment[] (latest 50) }` |
| POST | `/payments` | `multipart/form-data`: `amountPaisa` (int ≥ 100), `method` EASYPAISA\|JAZZCASH, `transactionRef` (6–40 `[A-Za-z0-9-]`, stored upper-case), `screenshot` (JPEG/PNG/WebP, ≤ 1 MB, signature checked) | 201 `CarrierPayment` (PENDING). 409 `ALREADY_EXISTS` if the same method + transaction ID is already pending or verified. 10/min. |
| GET | `/payments/:id/screenshot` | — | image bytes (own payments only, 403 otherwise) |

```ts
interface CarrierPayment { id: string; amountPaisa: number; method: 'EASYPAISA' | 'JAZZCASH';
  transactionRef: string; status: 'PENDING' | 'VERIFIED' | 'REJECTED'; reviewNote: string | null;
  reviewedAt: string | null; createdAt: string }
```

### Admin (role ADMIN)
| Method | Path | Request | 2xx response |
|---|---|---|---|
| GET | `/admin/dues` | `page`, `pageSize`, `q` (name, business, mobile), `show` owing (default) \| all | `Page<CarrierDue> & { totals: { owedPaisa, paidPaisa, pendingPaisa, outstandingPaisa } }`, biggest balance first |
| GET | `/admin/payments` | `page`, `pageSize`, `q` (TID, carrier name, mobile), `status` | `Page<AdminPayment> & { pendingCount }`; oldest first when `status=PENDING` |
| GET | `/admin/payments/:id/screenshot` | — | image bytes |
| POST | `/admin/payments/:id/verify` | `{ note?: string (≤ 300) }` | `CarrierPayment` (VERIFIED) |
| POST | `/admin/payments/:id/reject` | `{ reason: string (3–300) }` | `CarrierPayment` (REJECTED); the carrier sees the reason |

Review is conditional on PENDING (409 `INVALID_STATE` if already reviewed), writes an `admin_actions` row (`PAYMENT_VERIFIED` / `PAYMENT_REJECTED`, target type `PAYMENT`) and a notification to the carrier (`PAYMENT_VERIFIED` / `PAYMENT_REJECTED`) in the same transaction.

```ts
type CarrierDue = { id; carrier: Party; owedPaisa; paidPaisa; pendingPaisa; balancePaisa; deliveredShipments; lastPaymentAt: string | null }
type AdminPayment = CarrierPayment & { carrier: Party; reviewedBy: { id; fullName } | null }
```
`AdminOverview` gains `attention.pendingPayments` and `totals.collectedPaisa` / `totals.outstandingPaisa`. `AppNotification.kind` gains `PAYMENT_VERIFIED` and `PAYMENT_REJECTED`.

## 8. Accounts, trust, route alerts and support

Added by migration `20261223090000_production_readiness` (additive). All paths are under `/api`.

### Changes to existing shapes
- `User` also has `email`, `homeCityId`, `verified`, `ratingAvg` (number or null), `ratingCount`.
- Every carrier, shipper or party summary also has `verified`, `ratingAvg`, `ratingCount`.
- `Shipment` also has `myReview: { rating, comment } | null`, `canReview`, `freightPaidAt` and `pricing.commissionBps`.
- `Notification` also has `link`: an in-app path, or null. Clients must open only paths that start with `/app` or `/admin`.
- New error code `CAPACITY_BELOW_BOOKED` (409): a trip's capacity cannot drop below what is booked.
- Requests are limited per signed-in user, and per IP only for visitors.

### Account
| Method | Path | Request | 2xx response |
|---|---|---|---|
| PATCH | `/users/me` | any of `fullName`, `businessName`, `email`, `homeCityId` | `{ user }`. A verified carrier cannot change `fullName`. |
| PATCH | `/users/me/password` | `currentPassword`, `newPassword` | 204. Other sessions are logged out. |
| GET | `/users/:id/profile` | - | Public profile: name, role, business, home city, `completedCount`, `memberSince`, trust fields, latest `reviews`. No phone or email. |
| POST | `/auth/forgot-password` | `phone` | 204 always, whether or not the number exists. Puts the request in the admin queue. |
| POST | `/auth/reset-password` | `token`, `newPassword` | 204. The link works once, for 24 hours. |

Ten wrong passwords for one number lock its login for 15 minutes.

### Bookings and trips
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/shipments/:id/cancel` | Either party | Before pickup. `reason` is required from the carrier. |
| POST | `/shipments/:id/freight-received` | Carrier | `{ received: boolean }`. A record only; no money moves. |
| POST | `/shipments/:id/review` | Either party | `{ rating: 1-5, comment? }`, once, after delivery. Not on direct bookings. |
| PATCH | `/trips/:id` | Carrier | Open trips. Route and date are locked once there are live bookings. |

### Route alerts
| Method | Path | Role | Notes |
|---|---|---|---|
| GET, POST | `/route-alerts` | Shipper | `originCityId`, `destinationCityId`, `weightKg`, `dateFrom`, `dateTo`. Up to 10 active, 90 days ahead. |
| DELETE | `/route-alerts/:id` | Shipper | 204 |
| GET | `/route-alerts/demand` | Carrier | `{ origin, destination, shippers, weightKg, dateFrom, dateTo }[]`. Never says who. |

A new trip that fits an alert sends a `ROUTE_MATCH` notification that links to `/app/search?from=&to=&date=&kg=`.

### Verification and support
| Method | Path | Role | Notes |
|---|---|---|---|
| GET, POST | `/verification` | Carrier | POST is multipart: `cnic`, `vehicle` (JPEG/PNG/WebP, 1 MB each). |
| GET, POST | `/support/tickets` | Shipper, carrier | `category`, `message`, `shipmentId?`. Up to 10 open. |
| GET | `/admin/verifications` | Admin | `status`, `q`, paging; adds `pendingCount` |
| GET | `/admin/verifications/:id/papers/cnic` or `/vehicle` | Admin | Image bytes |
| POST | `/admin/verifications/:id/approve` or `/reject` | Admin | Reject needs `reason` and erases the photos. |
| GET | `/admin/tickets` | Admin | `status`, `q`, paging; adds `openCount` |
| POST | `/admin/tickets/:id/resolve` | Admin | `reply`, 3 to 1000 characters |
| GET | `/admin/password-resets` | Admin | `status=waiting` or `all`; adds `waitingCount` |
| POST | `/admin/password-resets/:id/issue` | Admin | `{ phone, link, expiresAt }`. The link is shown once; only its hash is stored. |
