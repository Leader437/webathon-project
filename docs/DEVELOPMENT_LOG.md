# WapsiLoad — Development Log

Chronological, newest last. Each entry: date, session summary, verification, next step.

---

## 2026-12-06 — Session 1: repository setup and planning

**Done**
- Inspected workspace: `C:\Users\user\Desktop\Webathon Project` was empty.
- `git init -b main`; added remote `origin` → `https://github.com/Leader437/webathon-project.git`. `git ls-remote` showed the remote repository has no commits.
- Analysed the problem and solution statements; wrote the planning documentation set in `docs/` (requirements, architecture, database, API, UI/UX, roadmap, checklist, CI/CD, deployment, env vars, ADRs, status, current task, known issues) and root `README.md` and `.gitignore`.

**Key decisions (proposed, see ARCHITECTURE_DECISIONS)**
- Prisma ORM; same-origin `/api` via Vercel rewrite with httpOnly cookie auth; capacity reserved atomically on acceptance with DB CHECK; money in integer paisa; distances estimated from city coordinates; polling for live updates; Redux Toolkit deferred.

**Verification**
- Documentation cross-checked for consistent endpoint names, table names, env var names and checklist counts.
- No code written, nothing committed, nothing pushed, nothing deployed.

**Next**
- Owner answers Q1–Q8 and approves the plan → start Phase 2 (scaffolding + Prisma schema).

## 2026-12-06 — Session 1 (cont.): plan approved, docs pushed

- Owner approved the plan; Q1–Q7 accepted with recommended defaults; Q8 (deadline) still open.
- First commit of planning docs pushed to `origin/main`.
- Next: Phase 2 — update ADR statuses to Accepted, scaffold backend and frontend, write Prisma schema.

## 2026-12-06 10:20 PKT — Deadline set, parallel build planned

- Deadline 12:20 PKT today. Work split: Laptop A frontend (`feature/frontend`), Laptop B backend (`feature/backend`).
- Added docs/API_CONTRACT.md (binding MVP interface with exact types) and docs/PARALLEL_WORK.md (ownership, timeline, MVP scope cut, Laptop B kickoff prompt).

## 2026-12-06 10:45 PKT — Frontend initialised

- `frontend/` created with Vite (react-ts template: React 19, Vite 8, TypeScript 7). Added React Router, TanStack Query, React Hook Form, Zod, lucide-react, Archivo variable font, Tailwind v4 (`@tailwindcss/vite`), Vitest + Testing Library + jsdom + MSW, Prettier. Linter is **oxlint** (the template's default) instead of ESLint.
- Strict TS, `@/` alias, `/api` dev proxy → `localhost:3000`, design tokens in `src/styles/index.css`, contract types in `src/types/api.ts`, `lib/http.ts` (cookies, X-Requested-With, ApiError), `lib/format.ts` (+ tests), router with placeholder landing and 404, `vercel.json` (Render URL placeholder), `.env.example`.
- Root `.nvmrc` (24) and `.editorconfig`.
- Verified: `npm run typecheck`, `npm run lint`, `npm test` (5 passed), `npm run build` all succeed.
- Disk: C: was full (0 GB); cleared the npm cache (7.9 GB, re-downloadable) to install.
- A local, uncommitted `backend/` folder exists on Laptop A from an interrupted scaffold; it is not part of the repo (backend is owned by Laptop B).

## 2026-12-06 11:20 PKT — Frontend MVP built and verified (Phase 3)

- Pages: landing, login, register, carrier dashboard, post trip (suggested rate), my trips, manage trip, requests, shipper dashboard, search, trip detail + booking, my shipments, shipment detail, public tracking, account, 404 + route error boundary. Route-level code splitting; role guards (`RequireAuth role=…`).
- API layer: `lib/http.ts` + TanStack Query hooks per feature; 401 anywhere clears the session; mutations invalidate trips/shipments/dashboard/search.
- Mock API (`src/mocks`, MSW): in-memory implementation of API_CONTRACT (capacity check on accept, OTP issued on accept and shown only to the shipper, check-in moves PICKED_UP → IN_TRANSIT, delivery needs OTP + photo). Only loaded in dev with `--mode mock` or `VITE_ENABLE_MSW=true`; verified absent from the production bundle.
- Browser verification (mock mode, 1024 px and 375 px): login validation; carrier posts a trip (truck type fills capacity, suggested rate applied); shipper searches Lahore → Karachi, opens the trip, requests 800 kg; carrier sees the request badge and hatched pending load, accepts, marks picked up, starts the trip, checks in at Multan; the delivery dialog validates the code; the public tracking page shows route, check-ins and history with no phone numbers or code; shipper dashboard, my shipments, account, role redirect and 404 checked.
- Fixed during verification: earnings chart bars collapsed to 0 height; mock invented earnings history (now only real payouts, with an empty-state line); search form controls squeezed at 1024 px (split into route row + options row); "Back to results" dropped the date (result links now carry the full query); trip-row links had no accessible name; mock login now survives reloads.
- Tests (Vitest, 16 passing): format utils, LoadBar meter, OtpInput typing/paste, login validation + server error + `next` redirect + role guard, and an API lifecycle test against the mock (request → accept → pickup → start → check-in → wrong OTP rejected → delivered; capacity race → `CAPACITY_EXCEEDED`; no session → 401).
- Checks: `npm run typecheck` ✓, `npm run lint` ✓ (0 errors, 7 accepted warnings, KI-15), `npm test` ✓, `npm run build` ✓ (main chunk 118 kB gzip).
- Skills: `frontend-design` for product UI; `design-taste-frontend` rules for the landing page, applied by hand (its gate scripts not run: deadline).
- Not done: Playwright e2e, Urdu web font, real-device photo check (KI-12 – KI-14).

## 2026-12-06 — Admin panel (branch `feature/admin-panel`)

**Done**
- Backend `admin` module: overview analytics, paginated users/trips/shipments/audit lists, user suspend/reactivate, trip and shipment cancel, delivery-code reset, delivery photo; `admin_actions` audit table (additive migration); seed can create the admin account from `ADMIN_PHONE`/`ADMIN_PASSWORD`.
- Frontend `/admin` panel (overview dashboard, users, trips, shipments, detail pages with actions, audit log), styled from the landing-page palette with a layout modelled on the Governex control panel. Admins are routed to `/admin` after login; shippers/carriers cannot open it.
- Docs: API_CONTRACT §5, API_DOCUMENTATION §14, DATABASE_DESIGN (`admin_actions`), ENVIRONMENT_VARIABLES, IMPLEMENTATION_CHECKLIST (OPT-1), KNOWN_ISSUES KI-17/18, BACKEND_LOG.

**Verification**
- Backend: typecheck, lint, build, unit 22/22, e2e 28/28 (8 new admin tests), `prisma migrate diff` shows no drift.
- Frontend: typecheck, lint (no new warnings), Vitest 16/16, build.
- Browser, against a local database with generated activity: login as admin → overview (all cards and charts), locked-code alert → shipment → reset code, user suspend, audit log, trips list, mobile layout.

**Next**
- Merge `feature/admin-panel`, let Render deploy (applies the migration), then create the production admin account with the seed.

## 2026-12-06 — Marketplace improvements (branch `feature/marketplace-improvements`)

**Done**
- Every dropdown is now a combobox: type in the box and the list below filters as you type (ranked: name starts with, word starts with, contains, province hint). Keyboard: arrows, Home/End, Enter, Escape. Used in search, booking, post trip, check-in, the booking-for-customer form and admin filters.
- 51 more cities on carrier routes (76 in total).
- Carriers can book space for their own customer from Manage trip ("Book space for a customer"); the booking is confirmed at once with a delivery code and tracking link to WhatsApp to the receiver or customer.
- Shippers see the truck's check-ins on the shipment page (Live panel) and in shipment rows; the tracking link shows them from acceptance.
- 5 wrong delivery codes lock delivery for 30 minutes with a live countdown for the driver; the shipper gets an alert (bell + home strip + shipment page) and can issue a new code to unlock at once.
- Docs: API_CONTRACT §6, API_DOCUMENTATION 14b, DATABASE_DESIGN, IMPLEMENTATION_CHECKLIST OPT-9, KNOWN_ISSUES KI-19–21, BACKEND_LOG.

**Verification**
- Browser against a local database: lock countdown and alert as shipper, check-ins on shipment and tracking pages, admin locked list; as a new carrier: post trip with typed city/truck filtering (new city Gwadar), then a direct booking with live price, landing on the accepted shipment with its code. This found that `/pricing/quote` was shipper-only; fixed and covered by e2e.

## 2026-12-06 — Carrier dues and payments (branch `feature/carrier-payments`)

**Done**
- Carriers get a **Dues** page: what they owe (commission on delivered loads), where to send it (Easypaisa / JazzCash from env), a form for amount, transaction ID and receipt screenshot (compressed in the browser), and their payment history with status and the admin's note.
- Admin **Payments** page (sidebar "Money"): outstanding / collected / awaiting review / total commission tiles, "Dues by carrier" table, and a review queue; opening a payment shows the screenshot with Verify / Reject. Sidebar badge and an overview "Payments to verify" alert.
- Carrier and shipper home dashboards restyled with the admin panel's Governex-inspired card system: night hero card with trend line, KPI tiles with count-up, area chart for monthly earnings, cards for open trips and recent shipments. Carrier home also shows dues.
- Docs: API_CONTRACT §7, DATABASE_DESIGN, ENVIRONMENT_VARIABLES, KNOWN_ISSUES KI-22/23, checklist OPT-10, BACKEND_LOG.

**Verification**
- Backend e2e 34/34. Browser against a local database: carrier dashboard + Dues page (phone width), payment submitted with a real PNG, admin dues table, review dialog with the screenshot, verify → collected updated and carrier dropped off the owing list; shipper home at 1280 px.

## 2026-12-23 — Production readiness (branch `feature/production-readiness`)

**Done:** everything in section 2 of [PRODUCTION_PLAN.md](PRODUCTION_PLAN.md), backend and frontend: alerts for every step, account editing, password recovery, reviews, profiles, verified carriers, route alerts, trip editing and re-posting, one-booking cancellation, freight record, printable bilty, support desk, three admin queues, help and legal pages, page titles, web app manifest, security headers, CI workflow.

**Verification**
- Backend: e2e 34 + 22, unit 24, typecheck, lint and build pass. Frontend: 35 tests, typecheck, lint (0 errors) and build pass.
- Browser, production build with the production security headers, against the real API on a local database: 29 routes at 375 px with no sideways scroll, and shipper, carrier and admin journeys including a full password recovery, a verification and a support reply.
- Not run yet: the CI workflow itself (it first runs when pushed) and anything on a real phone.

## 2026-12-23: Released to production; new burgundy palette

**Done**
- Merged `feature/production-readiness` into `main` (`5ee2162`) and pushed. CI passed (frontend, backend, backend-e2e); Render deployed the API. Vercel built the release but the production domain stayed on an older deployment until the owner promoted it by hand.
- Owner asked for a more premium palette: burgundy, porcelain and copper replace green, beige and gold (UI_UX_GUIDELINES section 2.1), on branch `feature/burgundy-palette`.
- Every hard-coded colour in components now uses a token from `styles/index.css`. New `success` token, because `lacquer` used to mean both "action" and "it worked".
- Icons, manifest, theme colour and share image re-rendered.

**Verification**
- Contrast ratios computed for the text and background token pairs. Frontend tests, typecheck, lint and production build pass. Landing page, shipper, carrier and admin screens looked at in the browser against a temporary local API; home and landing also at 375 px.
