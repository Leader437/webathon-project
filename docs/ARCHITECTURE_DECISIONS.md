# WapsiLoad — Architecture Decision Records

Format: context → decision → consequences. Status: **Proposed** (awaiting owner approval), **Accepted**, **Superseded**.

---

### ADR-001 — Monorepo with two independent npm projects
**Status:** Proposed
**Context:** One GitHub repo must hold frontend and backend; Vercel and Render build from a root directory.
**Decision:** `frontend/` and `backend/` each have their own `package.json` and lockfile. No npm workspaces, no shared package. Frontend API types mirror backend DTOs (kept in sync via Swagger).
**Consequences:** Simple, host-friendly builds and no workspace hoisting issues on Windows/Render. Small duplication of types — accepted.

### ADR-002 — Prisma as the single ORM
**Status:** Proposed
**Context:** Need typed data access, reviewable migrations, Neon compatibility, a few raw SQL queries.
**Decision:** Prisma with `prisma migrate`. Raw SQL via `$queryRaw`/`$executeRaw` tagged templates for route matching and conditional capacity updates. CHECK constraints and partial indexes added by editing `--create-only` migrations.
**Consequences:** Strong typing, SQL migration files in git, `directUrl` support for Neon. No TypeORM anywhere.

### ADR-003 — NestJS modular REST API with global prefix `/api`
**Status:** Proposed
**Decision:** One Nest module per domain area (see SYSTEM_ARCHITECTURE §4.2); global prefix `api`; guards for auth/roles; services own business rules and ownership checks.
**Consequences:** Clear boundaries; Swagger generated from DTOs.

### ADR-004 — Same-origin API via Vercel rewrite; httpOnly cookie sessions
**Status:** Proposed
**Context:** Frontend (`*.vercel.app`) and backend (`*.onrender.com`) are different sites; third-party cookies are blocked by Safari and increasingly by Chrome. Storing tokens in `localStorage` exposes them to XSS.
**Decision:** Vercel rewrites `/api/*` to Render, so the browser sees one origin. Access token = JWT (15 min) in an httpOnly cookie; refresh token = opaque random value (7 days) in an httpOnly cookie scoped to `/api/auth`, stored as SHA-256 hash, rotated on every use with family revocation on reuse. CSRF mitigated by `SameSite=Lax`, JSON-only bodies and a required `X-Requested-With` header on mutations. Local dev uses the Vite proxy to mirror this.
**Consequences:** No token handling in JS, works in all browsers. Every API call takes an extra hop through Vercel's edge (small latency). Preview deployments share the production backend.

### ADR-005 — Delivery photos stored in Postgres (bytea) for MVP
**Status:** Proposed — depends on **Q6**
**Context:** Render's free filesystem is ephemeral; adding an object store means another account and SDK.
**Decision:** Store compressed photos (≤ 1 MB, JPEG/PNG/WebP, MIME-sniffed) in a dedicated `delivery_proofs` table; never selected in list queries; served through authorised endpoints.
**Consequences:** No extra service. Neon free tier (0.5 GB) limits volume — fine for MVP/demo. Migration path: move to object storage and keep the same API.

### ADR-006 — Trip-wide capacity, reserved on acceptance
**Status:** Proposed
**Context:** Capacity must never be overbooked; carriers decide which requests to take.
**Decision:** Capacity is a single number per trip (not per segment). Requests do not hold capacity; **acceptance** reserves it in a transaction with a conditional `UPDATE … WHERE booked_kg + w <= capacity_kg`, backed by a CHECK constraint. Pending requested kg is displayed separately.
**Consequences:** Simple and provably safe. Conservative: space freed at an intermediate drop is not resold for later segments (OPT-2). Shippers may see a request fail if others are accepted first — handled with clear messaging.

### ADR-007 — Validation: class-validator (API) and Zod (frontend)
**Status:** Proposed
**Decision:** Backend uses Nest's idiomatic `ValidationPipe` with class-validator DTOs (whitelist + forbid unknown). Frontend uses Zod schemas with React Hook Form. Rules are kept identical and listed in API_DOCUMENTATION.
**Consequences:** Each side uses its ecosystem's standard; rules duplicated in two places — covered by tests on both sides.

### ADR-008 — Redux Toolkit deferred until a real need appears
**Status:** Proposed
**Context:** Stack allows Redux Toolkit "when needed". Nearly all state is server state (TanStack Query); search criteria belong in the URL; auth user comes from `/auth/me`.
**Decision:** Do not add Redux Toolkit initially. Add it only if a cross-page client state emerges (e.g. a multi-page booking draft).
**Consequences:** Fewer dependencies and less boilerplate. Revisit at Phase 3 review.

### ADR-009 — Polling instead of WebSockets for live updates
**Status:** Proposed
**Decision:** TanStack Query `refetchInterval` (20 s on request/tracking screens, paused in background tabs).
**Consequences:** Works through the Vercel rewrite and with Render free instances; updates arrive within ~20 s, which suits freight timescales.

### ADR-010 — Money as integer paisa; weights as integer kg
**Status:** Proposed
**Decision:** All monetary values stored and transmitted as integer paisa; rates per kg also in paisa. Rounding: freight = weight × rate (exact integer), commission = round half-up of freight × bps / 10000, payout = freight − commission.
**Consequences:** No floating-point errors; CHECK `freight = commission + payout` guarantees consistency.

### ADR-011 — Estimated distances from city coordinates; no maps API
**Status:** Proposed
**Decision:** Distance = haversine(city A, city B) × `ROAD_DISTANCE_FACTOR` (1.2), summed along consecutive stops for a segment. All UI showing derived prices says "estimated".
**Consequences:** No API keys, no rate limits, deterministic tests. Less accurate than real road distances — acceptable and transparent.

### ADR-012 — Phone + password authentication, no SMS
**Status:** Proposed — depends on **Q2**
**Decision:** Phone number (normalised `+923XXXXXXXXX`) is the login identifier; email optional. No SMS verification or messaging (paid). The shipper shares the delivery code and tracking link with the receiver manually (copy / WhatsApp share intent).
**Consequences:** Zero cost and familiar to carriers. Phone ownership is not verified in MVP (listed in KNOWN_ISSUES).

### ADR-013 — Migrations run in the Render build step
**Status:** Proposed
**Context:** Render pre-deploy commands are not available on the free plan.
**Decision:** `prisma migrate deploy` is the last build command step, using `DIRECT_URL`.
**Consequences:** Migrations must be backward-compatible (expand/contract) since the old instance keeps serving until the new one is healthy.

### ADR-014 — Seeded city list, no free-text cities
**Status:** Proposed
**Decision:** Routes and searches use IDs from a seeded `cities` table (~25 corridor cities with coordinates and Urdu names).
**Consequences:** Reliable matching (no spelling variants) and distance estimation. Adding cities requires a seed update.

### ADR-015 — Single role per account; carrier performs driver actions
**Status:** Proposed — depends on **Q3**
**Decision:** Account role is SHIPPER or CARRIER (ADMIN optional). Trips store optional driver name/phone as text; delivery/check-in actions are performed by the carrier account.
**Consequences:** Matches owner-operators; fleet owners with hired drivers share the login or call the driver (future: driver sub-accounts).
