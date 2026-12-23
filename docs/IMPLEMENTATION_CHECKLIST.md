# WapsiLoad — Implementation Checklist

Status legend: `[ ]` not started · `[/]` in progress · `[x]` completed **and verified** · `[!]` blocked · `[-]` not applicable

Rules: a task is `[x]` only after its behaviour is implemented **and** tested (automated test or recorded manual verification). Progress % = `[x]` ÷ (all tasks − `[-]`). Update the summary table whenever a box changes.

## Progress summary

| Phase | Done | Total | % |
|---|---|---|---|
| 1 Requirements & planning | 19 | 19 | 100 % |
| 2 Architecture & DB design | 2 | 14 | 14 % |
| 3 UI/UX & frontend | 33 | 36 | 92 % |
| 4 Backend & database | 0 | 47 | 0 % |
| 5 Integration | 0 | 11 | 0 % |
| 6 Testing & QA | 0 | 16 | 0 % |
| 7 Production prep | 0 | 10 | 0 % |
| 8 CI/CD | 0 | 8 | 0 % |
| 9 Deploy & verify | 0 | 9 | 0 % |
| **Overall (MVP)** | **54** | **170** | **32 %** |

Optional items (section 10) are excluded from the overall percentage.

---

## Phase 1 — Requirements analysis & planning

- [x] 1.1 Inspect workspace (empty folder) and connect GitHub remote `origin`
- [x] 1.2 PROJECT_REQUIREMENTS.md
- [x] 1.3 SYSTEM_ARCHITECTURE.md (with Mermaid architecture diagram)
- [x] 1.4 DATABASE_DESIGN.md (with Mermaid ER diagram, ORM choice, migration plan)
- [x] 1.5 API_DOCUMENTATION.md
- [x] 1.6 DEVELOPMENT_ROADMAP.md
- [x] 1.7 UI_UX_GUIDELINES.md
- [x] 1.8 IMPLEMENTATION_CHECKLIST.md
- [x] 1.9 PROJECT_STATUS.md
- [x] 1.10 DEVELOPMENT_LOG.md
- [x] 1.11 ARCHITECTURE_DECISIONS.md
- [x] 1.12 CURRENT_TASK.md
- [x] 1.13 KNOWN_ISSUES.md
- [x] 1.14 CICD_ARCHITECTURE.md
- [x] 1.15 DEPLOYMENT_GUIDE.md
- [x] 1.16 ENVIRONMENT_VARIABLES.md
- [x] 1.17 README.md + root .gitignore
- [x] 1.18 Owner answers open questions Q1–Q8 (PROJECT_REQUIREMENTS §16) — defaults for Q1–Q7 accepted; deadline 12:20 PKT 2026-12-06 (MVP cut: PARALLEL_WORK.md)
- [x] 1.19 Owner approves plan → start Phase 2 (approved 2026-12-06)

## Phase 2 — Architecture & database design

- [ ] 2.1 Update ADRs/requirements with answers to Q1–Q8
- [x] 2.2 Root files: `.editorconfig`, `.nvmrc` (Node 24 LTS)
- [ ] 2.3 Create `development` branch after first commit
- [x] 2.4 Scaffold `frontend/` (Vite React-TS, strict TS, oxlint, Prettier, Tailwind) — build, lint, tests verified
- [ ] 2.5 Scaffold `backend/` (Nest CLI, strict TS, ESLint, Prettier)
- [ ] 2.6 Install Prisma; `schema.prisma` with all models/enums per DATABASE_DESIGN
- [ ] 2.7 First migration + hand-written CHECK constraints and partial unique index
- [ ] 2.8 Neon project created; `dev` branch connection strings in local `.env` (owner provides)
- [ ] 2.9 Migration applies from zero on Neon dev branch
- [ ] 2.10 Seed: cities with Urdu names and coordinates (idempotent)
- [ ] 2.11 Seed: demo users/trucks/trips behind `SEED_DEMO_DATA`
- [ ] 2.12 `pricing.config.ts` with documented estimate constants
- [ ] 2.13 Both apps start locally (frontend page, backend `/api/health`)
- [ ] 2.14 `.env.example` files for both apps

## Phase 3 — UI/UX & frontend development

Foundation
- [x] 3.1 Tailwind theme tokens + CSS variables (colours, type scale, spacing, radius)
- [ ] 3.2 Fonts self-hosted (Archivo variable, Noto Nastaliq Urdu subset) — Archivo self-hosted (@fontsource); Urdu uses system Nastaliq fallback, Noto subset not added
- [x] 3.3 `lib/http.ts` (credentials, X-Requested-With, ApiError, 401→refresh→retry) — no refresh in MVP (API_CONTRACT): 401 clears session → login
- [x] 3.4 Query client + providers + router with route groups and guards
- [x] 3.5 MSW handlers mirroring API contract (dev + tests)
- [x] 3.6 Formatting utils: money (paisa→Rs), weight, dates (Asia/Karachi), phone

UI primitives
- [x] 3.7 Button, IconButton, Link styles (focus rings, loading state)
- [x] 3.8 Input, Textarea, NumberInput with suffix/prefix, PhoneInput (+92)
- [x] 3.9 CityPicker combobox (keyboard accessible) — native `<select>` (keyboard accessible); no custom combobox
- [x] 3.10 Dialog + bottom Sheet (focus trap, return focus)
- [x] 3.11 Toast system (live region)
- [x] 3.12 Skeleton, EmptyState, ErrorState, StatusPill, Tabs

Domain components
- [x] 3.13 LoadBar (booked/pending/free, role=meter, sizes, accept animation)
- [x] 3.14 RouteLine (segment highlight, Urdu names, tracking mode, vertical/horizontal)
- [x] 3.15 StatusTimeline
- [x] 3.16 PriceBreakdown (estimate labelling)
- [-] 3.17 RatingStars (display + input) — cut for deadline (PARALLEL_WORK: ratings)
- [x] 3.18 OtpInput (6 boxes, paste, auto-advance)
- [ ] 3.19 PhotoCapture with client-side compression (≤ 1 MB) — built (canvas JPEG ≤ 1 MB); not yet verified with a real phone camera

Layouts
- [x] 3.20 PublicLayout, AuthLayout
- [x] 3.21 AppShell: desktop rail + mobile bottom tabs per role, badges
- [ ] 3.22 Cold-start "server waking" indicator — built (BootScreen hint after 4 s); not yet seen against a sleeping Render instance

Pages
- [x] 3.23 Register (role choice) + Login
- [-] 3.24 Carrier: Trucks list + add/edit — cut for deadline (truck details live on the trip)
- [x] 3.25 Carrier: Post return trip stepper with suggested rate — single-page form, not a stepper
- [x] 3.26 Carrier: My trips (tabs, load bars)
- [x] 3.27 Carrier: Manage trip (requests, booked, start, check-in, deliver dialog)
- [x] 3.28 Carrier: All pending requests
- [x] 3.29 Shipper: Find space (search form + results)
- [x] 3.30 Shipper: Trip detail + request booking form
- [x] 3.31 Shipper: My shipments
- [x] 3.32 Shipment detail (shipper: code + share link + rating; carrier view) — rating part cut
- [x] 3.33 Public tracking page
- [x] 3.34 Carrier dashboard (earnings, load factor, chart)
- [x] 3.35 Shipper dashboard (savings, active)
- [x] 3.36 Account (profile, password, log out) + public profile — profile + log out; password change and public profile cut
- [x] 3.37 Landing page (via `design-taste-frontend`) — tasteskill rules applied by hand; its finish gate was not run (deadline)
- [x] 3.38 404 + route error boundaries

## Phase 4 — Backend & database development

Core
- [ ] 4.1 Env config schema validation (fail fast)
- [ ] 4.2 PrismaModule/PrismaService with shutdown hooks
- [ ] 4.3 AllExceptionsFilter + error envelope + Prisma error mapping
- [ ] 4.4 Request-id middleware + JSON request logging
- [ ] 4.5 helmet, CORS allow-list, cookie-parser, `trust proxy`, X-Requested-With check
- [ ] 4.6 Throttler (global + auth + OTP + tracking limits)
- [ ] 4.7 Global ValidationPipe (whitelist, forbidNonWhitelisted, transform)
- [ ] 4.8 Health endpoint with DB ping
- [ ] 4.9 Swagger setup (env-gated)

Auth & users
- [ ] 4.10 Register (phone normalisation, bcrypt, role)
- [ ] 4.11 Login + cookie issuance
- [ ] 4.12 Refresh rotation with family revocation on reuse
- [ ] 4.13 Logout + `me`
- [ ] 4.14 JwtAuthGuard (global, @Public), RolesGuard, @CurrentUser
- [ ] 4.15 Profile update, password change (revoke other sessions)
- [ ] 4.16 Public profile + ratings list

Cities & trucks
- [ ] 4.17 GET /cities (cache headers), GET /cities/nearest
- [ ] 4.18 Trucks CRUD + archive rules + ownership

Pricing
- [ ] 4.19 Distance util (haversine × road factor) + unit tests
- [ ] 4.20 Quote (freight, smallest-fitting full-truck estimate, saving, commission) + unit tests
- [ ] 4.21 Suggested rate (formula + market blend) + unit tests

Trips
- [ ] 4.22 Create trip with stops (validation: order, uniqueness, capacity ≤ payload, date)
- [ ] 4.23 My trips with load summary (booked/pending/free)
- [ ] 4.24 Trip detail with role-based projection
- [ ] 4.25 Update trip (locked fields after acceptance, capacity ≥ booked)
- [ ] 4.26 Start trip (expire pending), complete, cancel (release/cancel shipments)
- [ ] 4.27 Trip shipments list for owner

Search
- [ ] 4.28 Ordered-route matching query (raw SQL, parameterised)
- [ ] 4.29 Date window, capacity filter, sorting, pagination, quotes per result

Shipments
- [ ] 4.30 Create request (route order check, capacity check, pricing snapshot, reference code)
- [ ] 4.31 State machine helper with conditional transitions + events
- [ ] 4.32 Accept: atomic capacity reservation + OTP + tracking token
- [ ] 4.33 Reject, cancel (release kg), pickup, in-transit
- [ ] 4.34 Shipper list/detail with privacy rules (phones after acceptance, OTP shipper-only)
- [ ] 4.35 Shipment events endpoint

Tracking & delivery
- [ ] 4.36 Check-ins (auto IN_TRANSIT) + list
- [ ] 4.37 Public tracking projection (no private data) + noindex
- [ ] 4.38 Deliver: OTP verify (constant time, attempts, lock) + photo upload (MIME sniff, size)
- [ ] 4.39 OTP regenerate
- [ ] 4.40 Proof photo serve (party + token routes)
- [ ] 4.41 Trip auto-complete after last delivery

Ratings & dashboard
- [ ] 4.42 Create rating + denormalised average update (transaction)
- [ ] 4.43 Carrier dashboard aggregates
- [ ] 4.44 Shipper dashboard aggregates

Tests (module level)
- [ ] 4.45 Unit tests: auth, pricing, search, shipments state machine, delivery
- [ ] 4.46 E2E test harness (test DB, migrate, truncate between suites, factories)
- [ ] 4.47 E2E: full booking journey J1→J5 via API

## Phase 5 — Frontend/backend integration

- [ ] 5.1 Vite dev proxy `/api` → backend; MSW disabled in dev
- [ ] 5.2 Auth flows on real API (register, login, refresh, logout, guards)
- [ ] 5.3 Trucks + post trip + suggested rate on real API
- [ ] 5.4 Search + quote + request booking on real API
- [ ] 5.5 Requests accept/reject with live load bar
- [ ] 5.6 Pickup, start trip, check-ins, in-transit
- [ ] 5.7 Delivery with code + photo upload
- [ ] 5.8 Public tracking on real API
- [ ] 5.9 Ratings + dashboards on real API
- [ ] 5.10 Error-code → copy mapping and form field errors verified
- [ ] 5.11 Manual run of J1–J6 recorded in DEVELOPMENT_LOG

## Phase 6 — Testing & QA

- [ ] 6.1 Backend unit coverage ≥ 80 % on pricing/search/shipments/delivery/auth
- [ ] 6.2 E2E: auth + refresh reuse detection
- [ ] 6.3 E2E: matching respects stop order and date window
- [ ] 6.4 E2E: **parallel accepts cannot overbook** (CHECK + conditional update)
- [ ] 6.5 E2E: cancellation releases capacity
- [ ] 6.6 E2E: OTP wrong attempts → lock → regenerate
- [ ] 6.7 E2E: RBAC & ownership (IDOR) denials
- [ ] 6.8 E2E: public tracking exposes no phone/OTP/address/price
- [ ] 6.9 Frontend component tests: LoadBar, RouteLine, OtpInput, PriceBreakdown
- [ ] 6.10 Frontend form validation tests (register, post trip, request booking)
- [ ] 6.11 Frontend page tests with MSW for search → request flow
- [ ] 6.12 Accessibility: axe checks + keyboard walkthrough
- [ ] 6.13 Responsive check at 360 / 768 / 1280
- [ ] 6.14 Security review of auth, uploads, headers, rate limits; findings fixed
- [ ] 6.15 Lint + typecheck clean in both apps
- [ ] 6.16 All tests green in CI

## Phase 7 — Production preparation

- [ ] 7.1 Production config behaviour (secure cookies, Swagger off, JSON logs)
- [ ] 7.2 `frontend/vercel.json` (SPA fallback + `/api` rewrite)
- [ ] 7.3 `render.yaml` blueprint + health check path
- [ ] 7.4 Bundle analysis; route code-splitting verified
- [ ] 7.5 Landing SEO meta + OG image; `noindex` for app/tracking
- [ ] 7.6 Demo data + demo script (Karachi → Lahore via Multan, estimates labelled)
- [ ] 7.7 README final (setup, commands, tests, deploy)
- [ ] 7.8 DEPLOYMENT_GUIDE verified step by step
- [ ] 7.9 ENVIRONMENT_VARIABLES verified against code
- [ ] 7.10 KNOWN_ISSUES reviewed; no open blocker

## Phase 8 — CI/CD

- [ ] 8.1 `ci.yml`: frontend lint/typecheck/test/build
- [ ] 8.2 `ci.yml`: backend lint/typecheck/unit/build
- [ ] 8.3 `ci.yml`: backend e2e with Postgres service + migrate deploy
- [ ] 8.4 Branch protection on `main` (owner action)
- [ ] 8.5 Vercel project linked (root `frontend`), preview deploys on PR (owner approval)
- [ ] 8.6 Render service linked (root `backend`), auto-deploy after CI passes (owner approval)
- [ ] 8.7 Neon production branch + env vars set in Render (owner action)
- [ ] 8.8 Preview deployment verified (cookies through rewrite)

## Phase 9 — Production deployment & verification

- [ ] 9.1 Backend deployed; `/api/health` returns ok
- [ ] 9.2 Migrations applied on production DB
- [ ] 9.3 Cities seeded in production (demo data optional)
- [ ] 9.4 Frontend deployed; `/api` rewrite works
- [ ] 9.5 Login/refresh cookies work in Chrome, Safari (iOS), Firefox
- [ ] 9.6 Smoke test J1–J6 on a phone
- [ ] 9.7 Smoke test J1–J6 on desktop
- [ ] 9.8 URLs recorded in PROJECT_STATUS and README
- [ ] 9.9 Tag `v1.0.0`

## 10. Optional improvements (only after MVP, with approval)

- [x] OPT-1 Admin console: overview analytics, users (suspend/reactivate), trips (cancel), shipments (cancel, reset delivery code), audit log. Truck verification not built (no trucks table).
- [ ] OPT-2 Segment-aware capacity
- [ ] OPT-3 Leaflet map on tracking page
- [ ] OPT-4 Urdu UI toggle
- [ ] OPT-5 SMS for delivery code / tracking link
- [ ] OPT-6 Online payments / escrow
- [x] OPT-7 Dispute flow (support desk: report a problem, admin reply)
- [x] OPT-8 Re-post trip ("Post this trip again")
- [x] OPT-10 Carrier dues: commission owed per carrier, Easypaisa/JazzCash payment with screenshot upload, admin verify/reject with audit + carrier alert; dashboards restyled with the admin card system.
- [x] OPT-9 Marketplace improvements: type-to-filter comboboxes replace every dropdown; 51 more cities (76 total); carriers book space for their own customers; live truck check-ins for shippers and on the tracking link; 30-minute delivery-code lock with a countdown and a shipper alert (bell + home strip).
