# WapsiLoad — Development Roadmap

Nine phases, executed in order. Mandatory (MVP) work comes before any optional item (OPT-x in [PROJECT_REQUIREMENTS.md](PROJECT_REQUIREMENTS.md)). Task-level tracking lives in [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md); this file explains sequence and dependencies.

```mermaid
flowchart LR
  P1[1 Requirements & planning] --> P2[2 Architecture & DB design]
  P2 --> P3[3 UI/UX & frontend]
  P2 --> P4[4 Backend & database]
  P3 --> P5[5 Integration]
  P4 --> P5
  P5 --> P6[6 Testing & QA]
  P6 --> P7[7 Production prep]
  P4 -. CI early .-> P8[8 CI/CD]
  P7 --> P8
  P8 --> P9[9 Deploy & verify]
```

> Pragmatic ordering note: Phase 3 and Phase 4 can overlap. The frontend is built against the API contract in [API_DOCUMENTATION.md](API_DOCUMENTATION.md) using MSW mock handlers, so it never waits on the backend; the basic CI workflow (Phase 8a) is added as soon as both projects are scaffolded so every later commit is checked.

## Phase 1 — Requirements analysis & planning
**Goal:** agreed scope and a complete plan. **Output:** all docs in `docs/`, open questions answered.
Dependencies: none. Exit: owner approves plan and answers Q1–Q8.

## Phase 2 — Architecture & database design
**Goal:** freeze contracts before code.
1. Confirm ADRs after open questions are answered.
2. Scaffold repo: root files (`.gitignore`, `.editorconfig`, `.nvmrc`), `frontend/` via Vite React-TS template, `backend/` via Nest CLI. Strict TS, ESLint, Prettier in both.
3. Write `schema.prisma` + first migration (incl. hand-written CHECKs and partial unique index); apply to a Neon `dev` branch.
4. Seed script: cities (+ Urdu names, coordinates); demo data behind `SEED_DEMO_DATA`.
5. Pricing constants file with documented estimates.
Exit: `prisma migrate dev` applies cleanly from zero; seed runs idempotently; both apps start with "hello" pages/endpoints.

## Phase 3 — UI/UX design & frontend development
Depends on: Phase 2 scaffolding, UI_UX_GUIDELINES.
1. Design tokens (Tailwind theme + CSS variables), fonts, base styles.
2. UI primitives: Button, Input, Select/Combobox (city picker), Dialog/Sheet, Toast, Skeleton, Badge/StatusPill, Tabs, EmptyState, ErrorState.
3. Domain components: LoadBar, RouteLine, StatusTimeline, PriceBreakdown, RatingStars, OtpInput, PhotoCapture.
4. Layouts: PublicLayout, AuthLayout, AppShell (rail + bottom tabs), route guards.
5. `lib/http.ts`, query client, MSW handlers mirroring the API contract.
6. Pages in priority order: auth → post trip → my trips/manage trip → search → trip detail/request → shipment detail → tracking → dashboards → trucks → account → landing (with `design-taste-frontend`) → 404.
Exit: every page renders all states against MSW; responsive at 360/768/1280; keyboard-usable.

## Phase 4 — Backend & database development
Depends on: Phase 2.
Order (each module = DTOs + service + controller + unit tests):
1. Core: config validation, PrismaService, exception filter, request-id/logging, helmet, CORS, throttler, health.
2. `auth` + `users` (cookies, refresh rotation, guards, decorators).
3. `cities`, `trucks`.
4. `pricing` (pure functions first, unit-tested).
5. `trips` (+ stops, load summary, lifecycle).
6. `search` (ordered-route SQL).
7. `shipments` (state machine, capacity reservation transaction) — **highest-risk module; concurrency e2e test required.**
8. `tracking` (check-ins, public projection), `delivery` (OTP, photo upload/serve).
9. `ratings`, `dashboard`.
10. Swagger docs; e2e test suite.
Exit: all endpoints in API_DOCUMENTATION implemented, unit + e2e tests green locally.

## Phase 5 — Frontend/backend integration
Depends on: 3 and 4.
1. Vite dev proxy `/api → http://localhost:3000`; switch MSW off in dev (kept for tests).
2. Wire each feature to real endpoints; map error codes to UI copy; field errors into forms.
3. Auth refresh flow end-to-end; role redirects.
4. Polling intervals; query invalidation after mutations.
5. Full manual run of journeys J1–J6 with seeded data.
Exit: J1–J6 pass end-to-end locally with no mocks.

## Phase 6 — Testing & QA
1. Backend unit coverage ≥ 80 % for `pricing`, `search`, `shipments`, `delivery`, `auth`.
2. Backend e2e: auth, trip posting, matching (order-sensitive), booking, **parallel accept cannot overbook**, cancellation releases kg, delivery OTP lockout, public tracking hides private data, RBAC/ownership denials.
3. Frontend: component tests (LoadBar, RouteLine, forms validation, OtpInput), page tests with MSW for critical flows.
4. Accessibility pass (axe in tests + manual keyboard/screen reader spot check); responsive pass.
5. Security review (auth, IDOR, upload, rate limits, headers); fix findings.
6. Optional: Playwright smoke for J2→J5.
Exit: all tests green in CI; no open P1/P2 issues in KNOWN_ISSUES.

## Phase 7 — Production preparation
1. Production env validation, `NODE_ENV=production` behaviour (Swagger off, JSON logs, secure cookies, `trust proxy`).
2. `vercel.json` (SPA fallback + `/api` rewrite), `render.yaml` blueprint, health check path.
3. Performance: bundle analysis, code-splitting, font subsetting, image compression check.
4. SEO/meta for landing: title, description, Open Graph image; `noindex` on `/track/*` and `/app/*`.
5. Demo seed data and demo script (Karachi → Lahore via Multan example with estimates labelled).
6. Final docs pass (README, DEPLOYMENT_GUIDE, ENVIRONMENT_VARIABLES).

## Phase 8 — CI/CD configuration
- **8a (early, right after scaffolding):** `.github/workflows/ci.yml` — on PR and push to `development`/`main`: install, lint, typecheck, unit tests, build for both apps; backend e2e with Postgres service container + `prisma migrate deploy`.
- **8b:** branch protection on `main` (PR required, CI required) — owner applies in GitHub settings.
- **8c:** Vercel project (root `frontend`), Render service (root `backend`, auto-deploy after CI checks pass), Neon production branch. Requires owner's accounts/approval.

## Phase 9 — Production deployment & verification
1. Create Neon production DB → set `DATABASE_URL`/`DIRECT_URL` on Render.
2. Deploy backend (migrations run in build) → verify `/api/health`.
3. Deploy frontend → verify `/api` rewrite, cookies, CORS.
4. Seed cities (and demo data if wanted).
5. Production smoke test of J1–J6 on phone and desktop.
6. Record URLs and results in PROJECT_STATUS; tag release `v1.0.0`.

## Critical path & risks

Critical path: schema → auth → trips → search → shipments (capacity) → delivery → integration → deploy.

| Risk | Mitigation |
|---|---|
| Overbooking bug | DB CHECK + conditional update + concurrency e2e test |
| Cookie/auth issues in production | Same-origin rewrite; test on deployed preview early (Phase 8c before Phase 9) |
| Render cold start during demo | Ping `/api/health` 2 minutes before; UI wake-up message |
| Scope creep | Optional items only after MVP checklist is complete |
| Unknown deadline | Q8 — cut order if short: admin → ratings comments → earnings chart → geolocation check-in |
