# WapsiLoad — System Architecture

## 1. Overview

WapsiLoad is a two-tier web application in one GitHub monorepo:

- **frontend/** — React 18 + TypeScript SPA built with Vite, hosted on **Vercel**.
- **backend/** — NestJS REST API (Node.js 20 LTS, TypeScript), hosted on **Render**.
- **Database** — PostgreSQL 16 on **Neon**, accessed through **Prisma** (ADR-002).

The browser only ever talks to the Vercel origin. Vercel rewrites `/api/*` to the Render service, so the API appears **same-origin** to the browser. This lets authentication use first-party httpOnly cookies without third-party cookie problems (ADR-004).

```mermaid
flowchart LR
  subgraph Client["Browser (mobile / desktop)"]
    SPA["React SPA<br/>TanStack Query · RHF + Zod · Router"]
  end

  subgraph Vercel["Vercel (frontend hosting)"]
    CDN["Static assets / CDN<br/>index.html, JS, CSS"]
    RW["Rewrite /api/* → Render"]
  end

  subgraph Render["Render (web service)"]
    API["NestJS API<br/>Guards · Pipes · Filters"]
    MOD["Modules: auth, users, cities, trucks,<br/>trips, search, pricing, shipments,<br/>tracking, delivery, ratings, dashboard"]
    PR["PrismaService"]
  end

  subgraph Neon["Neon (managed Postgres)"]
    DB[("PostgreSQL 16<br/>pooled endpoint")]
  end

  GH["GitHub repo<br/>main · development · feature/*"]
  GHA["GitHub Actions CI<br/>lint · typecheck · test · build"]

  SPA -- "GET pages/assets" --> CDN
  SPA -- "fetch /api/... (cookies)" --> RW
  RW -- "HTTPS proxy" --> API
  API --> MOD --> PR -- "SQL over TLS" --> DB
  GH -- "push / PR" --> GHA
  GH -- "Git integration (frontend/)" --> Vercel
  GH -- "auto-deploy after CI (backend/)" --> Render
```

## 2. Technology stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend framework | React 18 + TypeScript (strict) + Vite | SPA, route-level code splitting |
| Styling | Tailwind CSS (v4) with design tokens from [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md) | No component library; own small primitives |
| Routing | React Router (data router) | Role-guarded route groups |
| Server state | TanStack Query | Caching, polling for live updates, mutations + invalidation |
| Client state | React state / URL search params; **Redux Toolkit only if a genuine global client state appears** (ADR-008) | Search criteria live in the URL (shareable) |
| Forms | React Hook Form + Zod (`@hookform/resolvers`) | Schemas mirror backend DTO rules |
| Icons | lucide-react | Tree-shaken |
| Backend | NestJS 10/11, Express adapter | REST, modular |
| Validation (API) | class-validator + class-transformer (global `ValidationPipe`, whitelist, forbidNonWhitelisted, transform) | Nest-idiomatic (ADR-007) |
| ORM / migrations | Prisma + `prisma migrate` | ADR-002 |
| Auth | `@nestjs/jwt`, `passport-jwt`, bcrypt, cookie-parser | Cookies via same-origin proxy |
| Security | helmet, `@nestjs/throttler`, CORS allow-list | |
| Uploads | Multer (built into `@nestjs/platform-express`) memory storage → Postgres bytea | ADR-005 |
| API docs | `@nestjs/swagger` at `/api/docs` (non-production or protected) | Generated from DTOs |
| Testing | Backend: Jest + Supertest. Frontend: Vitest + React Testing Library + MSW. Optional: Playwright smoke | |
| CI | GitHub Actions | Postgres service container for e2e |
| Hosting | Vercel Hobby · Render Free · Neon Free | No paid services without approval |

## 3. Repository structure

```
webathon-project/
├── frontend/
│   ├── public/                    # favicon, og image, static assets
│   ├── src/
│   │   ├── app/                   # router.tsx, providers.tsx, queryClient.ts, guards
│   │   ├── layouts/               # PublicLayout, AppShell (sidebar / bottom tabs), AuthLayout
│   │   ├── components/
│   │   │   ├── ui/                # Button, Input, Select, Dialog, Toast, Skeleton, Badge…
│   │   │   └── domain/            # LoadBar, RouteLine, StatusTimeline, PriceBreakdown, RatingStars, CityPicker
│   │   ├── features/
│   │   │   ├── auth/              # api.ts (hooks), schemas.ts (zod), pages/, components/
│   │   │   ├── trucks/
│   │   │   ├── trips/             # carrier: post, list, manage
│   │   │   ├── search/            # shipper: find space, results
│   │   │   ├── shipments/         # shipper + carrier shipment views, delivery
│   │   │   ├── tracking/          # public tracking page
│   │   │   ├── ratings/
│   │   │   ├── dashboard/
│   │   │   └── landing/
│   │   ├── lib/                   # http.ts (fetch wrapper), money.ts, weight.ts, dates.ts, image-compress.ts
│   │   ├── styles/                # tokens.css, base.css
│   │   ├── types/                 # API response types (mirroring backend DTOs)
│   │   └── main.tsx
│   ├── tests/                     # test setup, MSW handlers
│   ├── index.html
│   ├── vercel.json                # SPA fallback + /api rewrite
│   ├── vite.config.ts · tsconfig.json · eslint.config.js · package.json
│   └── .env.example
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/            # committed SQL migrations
│   │   └── seed.ts                # cities, demo users/trucks/trips
│   ├── src/
│   │   ├── main.ts · app.module.ts
│   │   ├── config/                # env schema validation, pricing.config.ts
│   │   ├── prisma/                # PrismaModule, PrismaService
│   │   ├── common/                # guards (jwt, roles), decorators (@Public, @Roles, @CurrentUser),
│   │   │                          # filters (http + prisma exception), interceptors, utils (phone, money, geo)
│   │   └── modules/
│   │       ├── auth/ users/ cities/ trucks/ trips/ search/ pricing/
│   │       ├── shipments/ tracking/ delivery/ ratings/ dashboard/ health/
│   │       └── admin/             # optional (OPT-1)
│   ├── test/                      # e2e specs (supertest), jest-e2e.json, test utils
│   ├── nest-cli.json · tsconfig*.json · eslint.config.mjs · package.json
│   └── .env.example
├── .github/workflows/ci.yml
├── docs/                          # all project documentation (this folder)
├── render.yaml                    # Render blueprint (backend service)
├── .gitignore · .editorconfig · .nvmrc
└── README.md
```

No npm workspaces and no shared package: frontend and backend each have their own `package.json` and lockfile so that Vercel and Render can build them independently from a root directory (ADR-001). API types are mirrored in `frontend/src/types` and kept in sync with Swagger output.

## 4. Backend architecture

### 4.1 Request pipeline

```
HTTP → helmet → cookie-parser → CORS → Throttler guard → JwtAuthGuard (global, @Public opt-out)
     → RolesGuard → ValidationPipe (DTO) → Controller → Service (business rules, ownership)
     → PrismaService (transactions) → Response DTO serializer
Errors → AllExceptionsFilter → uniform JSON error envelope
```

### 4.2 Modules and responsibilities

| Module | Responsibility |
|---|---|
| `auth` | Register, login, refresh rotation, logout, `me`; cookie handling; JWT strategy |
| `users` | Profile update, password change, public profile (ratings, counts) |
| `cities` | Seeded city list; distance helper (haversine × road factor) |
| `trucks` | Carrier truck CRUD (archive instead of delete) |
| `trips` | Post/edit/cancel/start/complete trips; trip stops; load summary |
| `search` | Ordered-route matching query, filtering, sorting |
| `pricing` | Quotes (freight, full-truck estimate, saving, commission), suggested rate |
| `shipments` | Request, accept (capacity reservation), reject, cancel, pickup, in-transit; status history; state machine |
| `tracking` | Trip check-ins; public tracking projection by token |
| `delivery` | OTP generation/regeneration/verification; proof-of-delivery photo upload/serve |
| `ratings` | Create ratings; aggregate for profiles |
| `dashboard` | Carrier and shipper aggregates |
| `health` | `GET /api/health` (DB ping) for Render health checks and warm-up |

### 4.3 Shipment state machine (enforced in `shipments` service)

```mermaid
stateDiagram-v2
  [*] --> REQUESTED: shipper requests
  REQUESTED --> ACCEPTED: carrier accepts (reserve kg)
  REQUESTED --> REJECTED: carrier rejects
  REQUESTED --> CANCELLED: shipper cancels
  REQUESTED --> EXPIRED: trip started / cancelled
  ACCEPTED --> PICKED_UP: carrier marks pickup
  ACCEPTED --> CANCELLED: shipper cancels / trip cancelled (release kg)
  PICKED_UP --> IN_TRANSIT: first check-in or manual
  IN_TRANSIT --> DELIVERED: OTP + photo verified
  PICKED_UP --> DELIVERED: OTP + photo verified (short hop)
  DELIVERED --> [*]
```

Each transition: (1) verify actor and ownership, (2) verify current status with a conditional `updateMany({ where: { id, status: from } })` so concurrent double-submits cannot both succeed, (3) write a `shipment_events` row, all inside one transaction.

### 4.4 Capacity reservation (core integrity rule)

Inside one interactive transaction on accept:

```sql
UPDATE trips
   SET booked_kg = booked_kg + $weight, updated_at = now()
 WHERE id = $tripId AND status = 'OPEN' AND booked_kg + $weight <= capacity_kg;
-- 0 rows → throw 409 CAPACITY_EXCEEDED (transaction rolls back)
UPDATE shipments SET status='ACCEPTED', ... WHERE id=$id AND status='REQUESTED';
-- 0 rows → throw 409 INVALID_STATE
INSERT INTO shipment_events ...;
```

Backed by `CHECK (booked_kg >= 0 AND booked_kg <= capacity_kg)` on `trips`. Cancellation of an accepted shipment decrements `booked_kg` in the same transaction.

### 4.5 Route matching query (search module)

```sql
SELECT t.id, a.seq AS pickup_seq, b.seq AS drop_seq
  FROM trips t
  JOIN trip_stops a ON a.trip_id = t.id AND a.city_id = $origin
  JOIN trip_stops b ON b.trip_id = t.id AND b.city_id = $destination
 WHERE a.seq < b.seq
   AND t.status = 'OPEN'
   AND t.departure_date BETWEEN $from AND $to
   AND t.departure_date >= CURRENT_DATE
   AND t.capacity_kg - t.booked_kg >= $weightKg;
```

Executed with `prisma.$queryRaw` (parameterised), then trips are hydrated with stops, truck and carrier rating, and quotes are computed per result by the pricing service.

## 5. Frontend architecture

- **Routing:** three route groups — public (`/`, `/login`, `/register`, `/track/:token`), shipper (`/app/...` with `role=SHIPPER`), carrier (`/app/...` with `role=CARRIER`). A `RequireAuth` loader fetches `/auth/me` (cached by TanStack Query) and redirects.
- **Data layer:** `lib/http.ts` is a thin `fetch` wrapper: base URL `VITE_API_BASE_URL` (default `/api`), `credentials: 'include'`, `X-Requested-With: wapsiload` header, JSON parsing, typed `ApiError` from the error envelope, and a single-flight **401 → POST /auth/refresh → retry once** handler. Each feature exposes query/mutation hooks in `features/<x>/api.ts`.
- **Live updates:** TanStack Query `refetchInterval` — 20 s on carrier requests, shipment detail and tracking pages; paused when the tab is hidden. No WebSockets (ADR-009).
- **Forms:** React Hook Form + Zod schemas per form; server validation errors (field-level) mapped back into the form.
- **State:** server state in TanStack Query; search criteria in URL params; small UI state local. Redux Toolkit is added only if a cross-page client state need appears (ADR-008).
- **Images:** delivery photo compressed in the browser (canvas → WebP/JPEG, max 1600 px, ≤ 1 MB) before upload.
- **Error boundaries:** route-level error elements with retry; global toast for mutation errors.

## 6. Authentication flow

```mermaid
sequenceDiagram
  participant B as Browser (SPA)
  participant V as Vercel /api rewrite
  participant A as NestJS API
  participant D as Postgres
  B->>V: POST /api/auth/login {phone, password}
  V->>A: proxy
  A->>D: find user, bcrypt.compare
  A->>D: insert refresh_tokens (hash, family, expiresAt)
  A-->>B: 200 user + Set-Cookie access_token (15m), refresh_token (7d, path=/api/auth)
  B->>V: GET /api/trips/mine (cookie access_token)
  V->>A: proxy
  A-->>B: 200 data
  Note over B,A: access token expires
  B->>A: GET … → 401 TOKEN_EXPIRED
  B->>A: POST /api/auth/refresh (cookie refresh_token)
  A->>D: verify hash, revoke old, insert new (rotation)
  A-->>B: 200 + new cookies
  B->>A: retry original request
```

- Reuse of a revoked refresh token revokes the whole token family (theft detection).
- Cookies: `httpOnly`, `Secure` (prod), `SameSite=Lax`, host-only on the Vercel domain.
- **Authorization:** global `JwtAuthGuard` → `RolesGuard` (`@Roles('CARRIER')`) → ownership checks in services (e.g. `trip.carrierId === user.id`). Shipment visibility: shipper owner or carrier of the trip only.

## 7. Error handling

Uniform error envelope from `AllExceptionsFilter`:

```json
{
  "statusCode": 409,
  "code": "CAPACITY_EXCEEDED",
  "message": "This truck no longer has 800 kg free. 650 kg is available.",
  "details": { "availableKg": 650 },
  "path": "/api/shipments/…/accept",
  "timestamp": "2026-12-06T10:00:00.000Z",
  "requestId": "…"
}
```

- Validation errors → 400 `VALIDATION_FAILED` with `details.fields: { field: [messages] }`.
- Prisma `P2002` (unique) → 409 `ALREADY_EXISTS`; `P2025` (not found) → 404.
- Unknown errors → 500 with generic message; full error logged with `requestId` (never sent to the client).
- Frontend maps `code` to user-facing copy and field errors into forms.

## 8. Data flow example — booking

1. Shipper submits the request form → Zod validation → `POST /api/shipments`.
2. API validates DTO, loads trip + stops, verifies order and capacity, snapshots pricing, inserts shipment (`REQUESTED`) + event.
3. Carrier's requests page polls `GET /api/trips/:id/shipments?status=REQUESTED` → sees it.
4. Carrier accepts → transaction in §4.4 → OTP + tracking token generated → 200.
5. TanStack Query invalidates trip and shipment queries; shipper's poll picks up `ACCEPTED`.

## 9. Deployment architecture (independent deploys)

| Part | Host | Root dir | Build | Start | Trigger |
|---|---|---|---|---|---|
| Frontend | Vercel | `frontend` | `npm ci && npm run build` → `dist` | static | Push to `main` → production; PRs → preview |
| Backend | Render web service | `backend` | `npm ci && npx prisma generate && npm run build && npx prisma migrate deploy` | `node dist/main.js` | Push to `main`, **after CI checks pass** |
| Database | Neon | — | migrations applied by Render build | — | — |

Details: [CICD_ARCHITECTURE.md](CICD_ARCHITECTURE.md), [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).

## 10. Environment variables

Backend secrets live in Render's environment settings; frontend public values in Vercel project settings; local values in git-ignored `.env` files with committed `.env.example`. Backend env is validated at boot (missing/invalid → process exits with a clear message). Full list: [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md).

## 11. Observability

- Nest `Logger` with JSON output in production, request-id middleware (`X-Request-Id` echoed), request logging (method, path, status, duration, user id — no bodies).
- `GET /api/health` returns `{ status, db, version, uptime }`.
- Render logs + Vercel logs; no paid APM.
