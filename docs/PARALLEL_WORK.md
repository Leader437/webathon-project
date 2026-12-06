# Parallel Build Plan — Deadline 12:20 PKT, 2026-12-06

Two Claude Code sessions build at the same time:

| | Laptop A (this one) | Laptop B |
|---|---|---|
| Owns | `frontend/`, `.github/workflows/`, shared docs | `backend/`, `render.yaml` |
| Branch | `feature/frontend` | `feature/backend` |
| Writes docs | `PROJECT_STATUS`, `IMPLEMENTATION_CHECKLIST`, `CURRENT_TASK`, `DEVELOPMENT_LOG`, `KNOWN_ISSUES` | **only** `docs/BACKEND_LOG.md` (and `docs/API_CONTRACT.md` if a change is unavoidable) |

**Binding interface:** [API_CONTRACT.md](API_CONTRACT.md). It overrides API_DOCUMENTATION.md. Change it only by committing the edit to the contract first and pushing it, then tell the other laptop.

## Timeline (PKT)

| Time | Laptop A (frontend) | Laptop B (backend) |
|---|---|---|
| 10:25–11:30 | Scaffold, design tokens, pages against mock data | Scaffold, Prisma schema + migration, seed, all contract endpoints |
| by 11:30 | Push `feature/frontend` | Push `feature/backend` (must run locally: `npm run start:dev`) |
| 11:30–11:50 | Merge both into `development`, run together locally, fix gaps | Fix contract bugs reported, push |
| 11:45 | Owner: Neon prod DB, Render service, Vercel project ready | |
| 11:50–12:15 | Merge to `main`, deploy, smoke test | Support deploy (Render env, migrations) |
| 12:20 | **Deadline** | |

Push to your feature branch at least every 20 minutes.

## MVP scope cut (overrides the full plan until after the deadline)

**Kept:** register/login/logout/me (single 7-day JWT cookie) · cities seed · post trip (truck details on the trip) · suggested rate (formula) · my trips with load bar · ordered-route search with quotes · request booking · accept (atomic capacity) / reject / shipper cancel · start trip / pickup / check-ins / in transit · delivery with OTP + photo · public tracking link · carrier and shipper dashboards · landing page.

**Cut for now (stay in the long-term plan):** refresh-token rotation, `refresh_tokens` table · separate trucks table and truck screens · ratings and public profiles · admin · geolocation check-in · OTP regeneration · shipment events endpoint · Swagger · pagination · most e2e tests (keep the concurrent-accept overbooking test if time allows).

**Database deltas vs DATABASE_DESIGN.md:** no `trucks`, `refresh_tokens`, `ratings` tables; `trips` gets `truck_type` and `truck_reg_no` columns instead of `truck_id`; `users` has no rating columns. Everything else as designed (CHECK on `booked_kg`, `trip_stops`, `shipment_events` kept for timeline, `trip_check_ins`, `delivery_proofs` bytea).

## Local integration settings

- Backend: `http://localhost:3000`, global prefix `/api`, CORS allows `http://localhost:5173` with credentials.
- Frontend: Vite on `5173`, proxy `/api` → `http://localhost:3000`.
- Both laptops use the same Neon `dev` branch if possible, so demo data is shared.

---

## Prompt to paste into Claude Code on Laptop B

> Copy everything inside the box below.

```
We are building WapsiLoad for a webathon. Deadline is 12:20 PKT today — hard stop. You own the BACKEND only. Another Claude session on another laptop is building the frontend in parallel.

Setup:
1. git clone https://github.com/Leader437/webathon-project.git && cd webathon-project
2. git checkout -b feature/backend
3. Read, in order: docs/PARALLEL_WORK.md, docs/API_CONTRACT.md (binding), docs/DATABASE_DESIGN.md, docs/SYSTEM_ARCHITECTURE.md (sections 4 and 6–7), docs/PROJECT_REQUIREMENTS.md §10 business rules. Follow the MVP scope cut in PARALLEL_WORK.md.

Build in backend/ (NestJS + TypeScript strict + Prisma + PostgreSQL on Neon), in this order, committing and pushing to origin feature/backend at least every 20 minutes:
a. Scaffold with Nest CLI. Global prefix /api. helmet, cookie-parser, CORS for http://localhost:5173 with credentials, global ValidationPipe (whitelist, forbidNonWhitelisted, transform), AllExceptionsFilter producing the exact error envelope in the contract, X-Requested-With: wapsiload check on mutating requests, env validation, GET /api/health.
b. Prisma schema per DATABASE_DESIGN.md with the MVP deltas in PARALLEL_WORK.md; first migration with hand-added CHECK booked_kg between 0 and capacity_kg and the partial unique index for one active request per shipper per trip. Seed ~25 Pakistani cities with Urdu names and lat/lng, plus demo data (1 carrier, 1 shipper, a Lahore→Multan→Karachi trip and a Karachi→Multan→Lahore trip) when SEED_DEMO_DATA=true. Demo password documented in backend/.env.example comments only.
c. Auth (bcrypt, single 7-day JWT in httpOnly cookie access_token), global JWT guard with @Public(), @Roles() guard, @CurrentUser().
d. Cities, pricing (constants in the contract §3; unit-test the formulas), trips, search (ordered-route raw SQL), shipments with the state machine and ATOMIC capacity reservation on accept (conditional UPDATE inside a transaction + DB CHECK), check-ins, delivery (OTP constant-time compare, max 5 attempts, photo via multer memory storage ≤1 MB stored as bytea), public tracking, dashboards.
e. render.yaml at repo root per docs/CICD_ARCHITECTURE.md §6. backend/.env.example with all variables from docs/ENVIRONMENT_VARIABLES.md (placeholders only).

Rules:
- Response shapes must match docs/API_CONTRACT.md exactly (field names, nulls present, paisa integers). If you must change the contract, edit docs/API_CONTRACT.md in a separate commit, push it, and say so clearly in your reply.
- Do not touch frontend/, .github/, or any docs file except docs/BACKEND_LOG.md (keep a short log there: what's done, what's missing, how to run) and the contract if unavoidable.
- Never commit .env or secrets. The database URL will be given to you by the user for backend/.env.
- Do not deploy anything. Do not merge into main or development.
- By 11:30 PKT the API must run locally with `npm run start:dev` and pass a manual curl run of: register → login → post trip → search → request → accept → pickup → start trip → check-in → deliver → tracking. Push it.
- Prefer working, simple code over completeness; skip anything in the "cut" list.
```

The owner must give Laptop B a Neon `dev` connection string (pooled → `DATABASE_URL`, direct → `DIRECT_URL`) for `backend/.env`.
