# WapsiLoad — Project Requirements

> Status: **Draft for approval** (Phase 1). Items marked **[OPEN Qn]** depend on an unresolved question listed in §16.

## 1. The problem

Freight in Pakistan moves mostly by road and mostly in one direction (up-country from Karachi). Trucks that deliver a full load often return partly or completely empty. Truck owners lose money on that empty return leg, and small businesses that need to ship 500 kg – 3 tons between cities have no simple way to find and book that free space. Brokers take a cut, pricing is opaque, there is no shipment tracking and no standard proof of delivery.

**Core problem:** there is no simple, trusted platform where truck owners can offer free space on return trips and small businesses can find and book it by weight, with transparent pricing, tracking and verified delivery.

> Figures: any industry statistic (e.g. "share of trucks returning empty") must be presented as an **estimate**. The demo uses one concrete Karachi → Lahore (via Multan) example with clearly labelled estimated prices.

## 2. Target users

| User | Description | Typical context |
|---|---|---|
| **Carrier** (truck owner / owner-operator) | Owns one or a few trucks, often drives one. Wants to fill return legs. | Mobile phone, often on the road, intermittent connectivity, practical and time-poor. |
| **Shipper** (small business) | Trader, small manufacturer, online seller, wholesaler shipping 500 kg – 3 t between cities. | Desktop or phone, price-sensitive, wants certainty and visibility. |
| **Receiver** | Person receiving goods at destination. Has **no account**. | Opens a public tracking link; holds the delivery OTP. |
| **Admin** (optional, **[OPEN Q4]**) | Platform operator. | Desktop; oversight and verification. |

## 3. Objectives

1. Let carriers turn empty return capacity into income in a few minutes per trip.
2. Let shippers find a truck already going their way and pay only for the kg they ship.
3. Make price and saving transparent before booking.
4. Guarantee a truck is never overbooked.
5. Give every shipment visible status, location check-ins and verifiable proof of delivery.
6. Build trust through delivery proof and two-way ratings.
7. Show both sides the value they gained (earnings, load factor, savings).

## 4. User roles and permissions

| Capability | Guest | Receiver (link) | Shipper | Carrier | Admin* |
|---|:-:|:-:|:-:|:-:|:-:|
| View landing / how it works | ✓ | ✓ | ✓ | ✓ | ✓ |
| Register / log in | ✓ | | | | |
| View public tracking page (by token) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Search trips matching a route | | | ✓ | | ✓ |
| Request a booking | | | ✓ | | |
| Cancel own shipment (before pickup) | | | ✓ | | |
| View own shipments, OTP, tracking link | | | ✓ | | |
| Manage own trucks | | | | ✓ | |
| Post / edit / cancel own return trips | | | | ✓ | |
| Accept / reject booking requests on own trips | | | | ✓ | |
| Mark pickup / in transit, post check-ins | | | | ✓ | |
| Confirm delivery (OTP + photo) | | | | ✓ | |
| Rate the other party after delivery | | | ✓ | ✓ | |
| View own dashboard | | | ✓ | ✓ | ✓ |
| View any user's public profile (ratings) | | | ✓ | ✓ | ✓ |
| Platform stats, verify trucks, suspend users | | | | | ✓ |

\* Admin is optional — see [OPEN Q4]. One account has exactly one role (Shipper **or** Carrier). Driver actions are performed by the Carrier account **[OPEN Q3]**.

## 5. Functional requirements (mandatory — MVP)

IDs are referenced by the checklist and tests.

### 5.1 Authentication & accounts (AUTH)
- **AUTH-1** Register with full name, phone number (Pakistani mobile, normalised to `+923XXXXXXXXX`), password, role (SHIPPER/CARRIER), optional email, optional business name (shipper) **[OPEN Q2]**.
- **AUTH-2** Log in with phone + password. Sessions use short-lived access JWT + rotating refresh token in httpOnly cookies.
- **AUTH-3** Log out (revokes refresh token).
- **AUTH-4** View and edit own profile; change password (requires current password).
- **AUTH-5** Role-based route protection on frontend and backend.

### 5.2 Cities & routes (CITY)
- **CITY-1** A seeded list of Pakistani cities (name, province, lat/lng) used for all route inputs (no free-text city names).
- **CITY-2** Estimated road distance between two cities = great-circle distance × road factor (config, default 1.2). Always labelled "estimated".

### 5.3 Trucks (TRUCK)
- **TRUCK-1** Carrier adds a truck: registration number (unique), truck type (Shehzore, Mazda, 6-wheeler, 10-wheeler, 22-wheeler trailer), max payload kg, optional nickname.
- **TRUCK-2** Carrier edits or archives a truck; a truck with an active trip cannot be archived.

### 5.4 Return trips (TRIP)
- **TRIP-1** Carrier posts a trip: truck, ordered stops (origin, 0..n via cities, destination), departure date, available capacity kg (≤ truck payload), rate per kg (PKR), optional driver name/phone, optional notes.
- **TRIP-2** While posting, the platform shows a **suggested rate per kg** (range + recommended value) for the corridor.
- **TRIP-3** Carrier sees all own trips with a **live load bar** (booked kg, pending-request kg, free kg).
- **TRIP-4** Carrier can edit an OPEN trip's rate, notes and capacity (capacity cannot drop below booked kg; stops/date locked once any shipment is accepted).
- **TRIP-5** Carrier can cancel a trip only before any shipment is picked up; accepted shipments are cancelled and shippers see the reason.
- **TRIP-6** Trip lifecycle: `OPEN → IN_PROGRESS → COMPLETED`, or `CANCELLED`. Starting a trip auto-expires pending requests.
- **TRIP-7** Trip completes automatically when every non-cancelled shipment on it is delivered, or manually by the carrier when none remain undelivered.

### 5.5 Search & matching (MATCH)
- **MATCH-1** Shipper searches by origin city, destination city, date and weight kg.
- **MATCH-2** Results include trips where **both** cities are stops on the route **in the correct order** (e.g. Karachi → Multan → Lahore matches Multan → Lahore, not Lahore → Multan).
- **MATCH-3** Only OPEN trips with departure date within the search window (date ± flexibility, default ±2 days, configurable 0–7) and free capacity ≥ requested weight.
- **MATCH-4** Each result shows: route with the shipper's segment highlighted, departure date, free kg, rate/kg, **price for this weight**, **estimated full-truck cost**, **saving**, carrier rating and completed-trip count.
- **MATCH-5** Sort by price (default), departure date, rating.

### 5.6 Pricing (PRICE)
- **PRICE-1** Shipment freight = weight kg × trip rate per kg (computed server-side, stored as a snapshot).
- **PRICE-2** Full-truck comparison = estimated cost of the **smallest truck type that fits the shipment weight** for the shipment's segment distance (config table of estimated per-km rates). Labelled "estimate".
- **PRICE-3** Saving = full-truck estimate − freight (shown only if positive).
- **PRICE-4** Platform commission = configurable rate (default 5 %) on freight, stored per shipment **[OPEN Q1]**.
- **PRICE-5** Suggested rate per kg for carriers = f(segment distance, truck type, return-leg discount) blended with the median of recent rates on the same corridor when ≥ 3 data points exist.

### 5.7 Shipments / bookings (SHIP)
- **SHIP-1** Shipper requests a booking on a trip: pickup city, drop city (both on route, in order), weight kg (1 – free capacity), goods description, goods category, pickup address, drop address, receiver name, receiver phone, optional notes.
- **SHIP-2** Carrier sees incoming requests and accepts or rejects (with optional reason).
- **SHIP-3** **Capacity control:** accepting a request reserves its weight in the same database transaction using a conditional update; if capacity is no longer sufficient the accept fails with a clear conflict error. The trip can never be overbooked (also enforced by a DB CHECK constraint).
- **SHIP-4** Shipper can cancel a REQUESTED or ACCEPTED shipment before pickup; reserved capacity is released.
- **SHIP-5** Status lifecycle: `REQUESTED → ACCEPTED → PICKED_UP → IN_TRANSIT → DELIVERED`; terminal side states `REJECTED`, `CANCELLED`, `EXPIRED`. Every transition is recorded with timestamp and actor (status history).
- **SHIP-6** Contact details (phone numbers) of the other party are revealed only after acceptance.
- **SHIP-7** On acceptance the system generates a 6-digit **delivery OTP** (visible only to the shipper) and a **public tracking token**.

### 5.8 Tracking (TRACK)
- **TRACK-1** Carrier posts **location check-ins** on a trip: a city (chosen from list, or detected from browser geolocation → nearest seeded city) plus optional note. A check-in applies to all active shipments on that trip. **[OPEN Q5]**
- **TRACK-2** First check-in after pickup moves PICKED_UP shipments to IN_TRANSIT (carrier can also mark it manually).
- **TRACK-3** Shipper can copy/share a **public tracking link** `https://<app-domain>/track/<token>`; no account needed.
- **TRACK-4** Public page shows status timeline, route progress with check-ins, ETA-free last-seen info, and the proof-of-delivery photo once delivered. It never shows the OTP or full phone numbers.

### 5.9 Proof of delivery (POD)
- **POD-1** Carrier confirms delivery by entering the receiver's OTP **and** uploading a photo (JPEG/PNG/WebP, compressed client-side, ≤ 1 MB). Both required. **[OPEN Q6]**
- **POD-2** Wrong OTP attempts are limited (5 per shipment); after that the shipper must regenerate the OTP.
- **POD-3** On success: status DELIVERED, delivered-at timestamp, photo stored, visible to shipper, carrier and tracking page.

### 5.10 Ratings & trust (RATE)
- **RATE-1** After DELIVERED, shipper and carrier can each rate the other once per shipment (1–5 stars + optional comment ≤ 500 chars).
- **RATE-2** Public profile shows average rating, rating count, completed shipments/trips, member since. Shown in search results and on requests.

### 5.11 Dashboards (DASH)
- **DASH-1** Carrier: total earnings (carrier payout from delivered shipments), earnings this month, trips completed, **average load factor** (booked kg ÷ capacity kg at departure), pending requests, upcoming trips, simple earnings-by-month chart.
- **DASH-2** Shipper: total shipments, active shipments, total spent, **total saved vs full truck**, recent shipments.

### 5.12 Notifications (in-app only)
- **NOTIF-1** Badge counts for pending requests (carrier) and status changes (shipper) via polling. No SMS/email/push in MVP **[OPEN Q2]**.

## 6. Optional improvements (post-MVP, only after approval)

| ID | Improvement |
|---|---|
| OPT-1 | Admin console (stats, user suspension, truck verification badge) — **[OPEN Q4]** |
| OPT-2 | Segment-aware capacity (space freed at intermediate drop points can be re-sold for later segments) |
| OPT-3 | Real map view (Leaflet + OpenStreetMap tiles) on tracking page |
| OPT-4 | Urdu language toggle |
| OPT-5 | SMS delivery of OTP / tracking link to receiver (paid provider) |
| OPT-6 | Online payment / escrow (JazzCash, Easypaisa) |
| OPT-7 | Dispute flow with admin resolution |
| OPT-8 | Recurring/route templates for carriers ("post the same return trip again") |

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| **Performance** | Search API p95 < 500 ms on seeded data (warm instance). Frontend initial JS < 250 KB gzip for public pages; route-level code splitting. LCP < 2.5 s on 4G for landing. |
| **Responsiveness** | Mobile-first. All carrier flows fully usable at 360 px width with one hand. Desktop layouts from 1024 px. |
| **Accessibility** | WCAG 2.1 AA: contrast, keyboard navigation, visible focus, labelled inputs, `prefers-reduced-motion` respected. |
| **Security** | OWASP Top 10 mitigations; hashed passwords (bcrypt); httpOnly cookies; RBAC on every endpoint; ownership checks; rate limiting on auth and OTP; input validation on both client and server; no secrets in the repo. |
| **Data integrity** | Capacity never negative/over capacity (transaction + CHECK constraint). Money stored as integer paisa. All state transitions validated server-side. |
| **Reliability** | Idempotent-safe state transitions (re-submitting the same transition returns a clear conflict, not a duplicate). Health endpoint for Render. |
| **Usability** | Plain English, sentence case, active-verb buttons; every list has loading, empty and error states. |
| **Maintainability** | TypeScript strict mode both sides; lint + format; modular NestJS modules; feature folders on frontend; documented ADRs. |
| **Testability** | Unit tests for pricing, matching, state machine, OTP; e2e API tests including a concurrent-booking test; frontend component tests for core flows. CI must pass before merge to `main`. |
| **Privacy** | Minimal personal data (no CNIC). Phone numbers revealed only after acceptance. Public tracking pages show no phone numbers or OTP. Tracking tokens are unguessable (≥ 128 bits). |
| **Cost** | Free tiers only (Vercel Hobby, Render Free, Neon Free) unless approved. |
| **Localisation** | Currency PKR, weights in kg, dates in `Asia/Karachi`, English UI **[OPEN Q7]**. |

## 8. Major modules

Backend: `auth`, `users`, `cities`, `trucks`, `trips`, `search` (matching), `pricing`, `shipments`, `tracking` (check-ins + public tracking), `delivery` (OTP + POD), `ratings`, `dashboard`, `health`, (`admin` optional).
Frontend: public site, auth, carrier workspace, shipper workspace, public tracking, shared domain components (load bar, route line, status timeline, price breakdown).

## 9. Main user journeys

### J1 — Carrier posts a return trip
Log in → *Post return trip* → pick truck → choose stops for the return leg (e.g. Lahore → Multan → Karachi after delivering Karachi → Lahore) → date → capacity kg → see suggested rate → set rate → publish → trip appears in *My trips* with an empty load bar.

### J2 — Shipper finds and books space
Log in → *Find space* → Multan → Karachi, date, 800 kg → results with price, full-truck estimate and saving → open trip → fill goods, addresses, receiver → *Request booking* → shipment shows *Requested*.

### J3 — Carrier accepts
Pending badge → open request (shipper rating visible) → *Accept* → load bar updates; shipper sees *Accepted*, OTP and tracking link; both see each other's phone.

### J4 — Pickup, transit, check-ins
Carrier *Mark picked up* → departs (*Start trip*) → posts check-ins at Sukkur, Hyderabad → shipment *In transit*; receiver follows public link.

### J5 — Delivery
At destination receiver gives OTP → carrier enters OTP + takes photo → *Confirm delivery* → status *Delivered*; photo visible to all three parties.

### J6 — Rating & dashboards
Both rate each other → carrier dashboard earnings and load factor update; shipper dashboard saving updates.

## 10. Business rules

1. A user has one role; carriers cannot book, shippers cannot post trips.
2. Trip stops: ≥ 2, no repeated city, ordered; departure date ≥ today (Asia/Karachi).
3. Trip capacity ≤ truck payload; capacity ≥ already booked kg.
4. A shipment's pickup stop must precede its drop stop on the trip.
5. Requested weight: integer kg, ≥ 1 (UI suggests ≥ 50), ≤ free capacity at request time.
6. Capacity is reserved at **acceptance**, not at request (ADR-006). Pending requests are shown separately on the load bar.
7. A shipper may have at most one active (REQUESTED/ACCEPTED) request per trip.
8. Only the trip's carrier can accept/reject/pickup/check-in/deliver its shipments.
9. Shipper can cancel only before PICKED_UP. Carrier can cancel a trip only before any pickup.
10. Starting a trip (`IN_PROGRESS`) expires all pending REQUESTED shipments; new requests are not accepted.
11. Delivery requires correct OTP + photo; max 5 failed OTP attempts before regeneration.
12. Ratings only after DELIVERED, once per rater per shipment, only between the two parties.
13. Prices are snapshotted at request time (rate changes do not affect existing requests).
14. Commission rate is snapshotted per shipment.
15. All monetary amounts are integer paisa in storage, shown as PKR rounded to whole rupees.

## 11. Data requirements (summary)
Users, refresh tokens, cities, trucks, trips, trip stops, shipments, shipment status events, trip check-ins, delivery proofs (photo), ratings. Full design: [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## 12. Authentication & authorization requirements
- Phone + password; bcrypt hashing (cost 12).
- Access JWT (15 min) + refresh token (7 days, rotated on use, stored hashed, revocable) — both in httpOnly, `Secure`, `SameSite=Lax` cookies served first-party through the Vercel `/api` rewrite (ADR-004).
- Global JWT guard with `@Public()` opt-out; `@Roles()` guard; service-level ownership checks.
- Rate limiting: login/register 10/min/IP; OTP verification 5 attempts/shipment.

## 13. External integrations
None required for MVP. Browser Geolocation API (no key). Optional later: OpenStreetMap tiles, SMS provider, payment gateway, object storage.

## 14. Technical challenges
1. **Overbooking under concurrency** → conditional atomic update + CHECK constraint + e2e concurrency test.
2. **Ordered route matching** efficiently → indexed `trip_stops(city_id, trip_id, seq)` with a single SQL self-join.
3. **Cross-site auth cookies** between Vercel and Render → same-origin proxy via Vercel rewrites.
4. **Photo storage** on ephemeral Render disk → store in Postgres (bytea, size-capped) for MVP **[OPEN Q6]**.
5. **Render free tier cold starts (~30–60 s)** → warm-up ping before demo; friendly "waking server" loading state.
6. **Credible pricing without real market data** → transparent formulas, configurable constants, every estimate labelled.
7. **Low-end mobile devices / slow networks** → small bundles, client-side image compression, optimistic UI only where safe.

## 15. Security & privacy considerations
- Server-side validation of every input (class-validator DTOs, whitelist + forbid unknown).
- Ownership checks prevent IDOR (users can only see shipments they are party to).
- OTP stored server-side, returned only to the shipper; constant-time comparison; attempt counter.
- Public tracking DTO is a dedicated, minimal projection.
- Helmet security headers, strict CORS allow-list, cookie flags, CSRF mitigated by SameSite + JSON-only API + custom `X-Requested-With` header check on mutating requests.
- Uploads: MIME sniffing + size limit; photos never served from user-controlled paths.
- Secrets only in Vercel/Render/Neon environment settings and local `.env` (git-ignored).
- Logs never contain passwords, tokens or OTPs.

## 16. Open questions (need your decision)

Each has a recommended default that the plan currently assumes.

| # | Question | Recommended default |
|---|---|---|
| Q1 | **Payments & commission.** Real online payment, or record commission only (cash paid to carrier offline)? Who bears the commission? | No real payments in MVP. Shipper pays freight to carrier directly (cash/bank). Platform records a 5 % commission deducted from carrier payout. |
| Q2 | **Login identifier & messaging.** Phone + password (no SMS verification), or email? Any SMS/email? | Phone + password, email optional, no SMS/email (paid). Shipper shares OTP + link via WhatsApp/copy. |
| Q3 | **Drivers.** Separate driver accounts, or carrier account performs driver actions? | Carrier account does everything; trip stores optional driver name/phone. |
| Q4 | **Admin role** in scope? | Minimal admin (stats + truck verification badge) only if time allows (optional). |
| Q5 | **Tracking & maps.** Schematic route progress or real map? | Schematic route line (no API keys, fast, on-brand); Leaflet map optional later. |
| Q6 | **Delivery photo storage.** Postgres (no extra service) or an object store (e.g. Cloudinary free tier)? | Postgres bytea, ≤ 1 MB per photo after client-side compression. |
| Q7 | **Language.** English only, or Urdu too? | English for MVP; Urdu city names shown alongside on route lines. |
| Q8 | **Deadline / demo date** for the webathon? | **Answered: 12:20 PKT, 2026-12-06.** Scope cut in [PARALLEL_WORK.md](PARALLEL_WORK.md). |
