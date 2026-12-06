# WapsiLoad

**Ship by the kilo on trucks already making the trip.**

WapsiLoad connects Pakistani truck owners who have free space on their return trips with small businesses that need to ship part of a truckload (≈ 500 kg – 3 t) between cities. Carriers post a return trip with its stops, free space and rate per kg; shippers find trucks whose route passes through both their cities in the right order, see the price for their exact weight next to an estimated full-truck cost, and book. Every shipment moves through clear stages with location check-ins, a public tracking link for the receiver, and proof of delivery (delivery code + photo).

> **Status:** Phase 1 (planning) complete, awaiting approval. No application code yet. See [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod (Redux Toolkit only if needed) |
| Backend | Node.js 20, NestJS, TypeScript, REST, JWT (httpOnly cookies), role-based access control |
| Database | PostgreSQL 16 on Neon, Prisma ORM + migrations |
| Testing | Jest + Supertest (backend), Vitest + React Testing Library + MSW (frontend) |
| CI/CD | GitHub Actions (checks), Vercel (frontend), Render (backend) |

## Repository structure

```
webathon-project/
├── frontend/          # React SPA (Vite) — deployed to Vercel        [Phase 2]
├── backend/           # NestJS API + Prisma — deployed to Render     [Phase 2]
├── .github/workflows/ # CI pipeline                                   [Phase 8]
├── docs/              # Project documentation (source of truth)
├── render.yaml        # Render blueprint                              [Phase 7]
└── README.md
```

## Documentation

| Document | Contents |
|---|---|
| [PROJECT_REQUIREMENTS](docs/PROJECT_REQUIREMENTS.md) | Problem, users, functional/non-functional requirements, business rules, open questions |
| [SYSTEM_ARCHITECTURE](docs/SYSTEM_ARCHITECTURE.md) | Architecture diagram, modules, auth flow, error handling, deployment |
| [DATABASE_DESIGN](docs/DATABASE_DESIGN.md) | ER diagram, tables, constraints, indexes, migrations |
| [API_DOCUMENTATION](docs/API_DOCUMENTATION.md) | All endpoints |
| [UI_UX_GUIDELINES](docs/UI_UX_GUIDELINES.md) | Design system, pages, components, states |
| [DEVELOPMENT_ROADMAP](docs/DEVELOPMENT_ROADMAP.md) | Phases and dependencies |
| [IMPLEMENTATION_CHECKLIST](docs/IMPLEMENTATION_CHECKLIST.md) | Every task with status |
| [ARCHITECTURE_DECISIONS](docs/ARCHITECTURE_DECISIONS.md) | ADRs |
| [CICD_ARCHITECTURE](docs/CICD_ARCHITECTURE.md) · [DEPLOYMENT_GUIDE](docs/DEPLOYMENT_GUIDE.md) · [ENVIRONMENT_VARIABLES](docs/ENVIRONMENT_VARIABLES.md) | Delivery pipeline and hosting |
| [PROJECT_STATUS](docs/PROJECT_STATUS.md) · [CURRENT_TASK](docs/CURRENT_TASK.md) · [DEVELOPMENT_LOG](docs/DEVELOPMENT_LOG.md) · [KNOWN_ISSUES](docs/KNOWN_ISSUES.md) | Session continuity |

**Starting a new work session?** Follow the procedure at the bottom of [docs/CURRENT_TASK.md](docs/CURRENT_TASK.md).

## Local setup (planned — available after Phase 2)

Prerequisites: Node.js 20 LTS, npm 10, Git, a PostgreSQL database (Neon `dev` branch recommended, or local Postgres 16).

```bash
git clone https://github.com/Leader437/webathon-project.git
cd webathon-project

# Backend
cd backend
cp .env.example .env          # fill DATABASE_URL, DIRECT_URL, JWT_ACCESS_SECRET
npm install
npx prisma migrate dev        # apply migrations
npx prisma db seed            # cities (+ demo data if SEED_DEMO_DATA=true)
npm run start:dev             # http://localhost:3000/api

# Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173 (proxies /api → :3000)
```

## Development commands (planned)

| Where | Command | Purpose |
|---|---|---|
| backend | `npm run start:dev` | API with watch mode |
| backend | `npm run lint` / `npm run typecheck` | Static checks |
| backend | `npm run test` / `npm run test:e2e` | Unit / end-to-end tests |
| backend | `npx prisma migrate dev --name <change>` | Create + apply a migration |
| backend | `npx prisma studio` | Browse the database |
| frontend | `npm run dev` | Vite dev server (proxies `/api` → backend on :3000) |
| frontend | `npm run dev:mock` | Vite dev server with the in-memory mock API (no backend needed). Seeded mock accounts are listed in `frontend/src/mocks/handlers.ts` |
| frontend | `npm run lint` / `npm run typecheck` | Static checks |
| frontend | `npm run test` | Vitest (components, login + route guards, full booking lifecycle against the mock contract) |
| frontend | `npm run build` | Production build to `dist/` |

## Testing

Backend unit tests cover pricing, matching, the shipment state machine, OTP and auth; e2e tests run against a real Postgres (including a concurrent-acceptance test proving trucks cannot be overbooked). Frontend tests cover domain components, form validation and the search → booking flow with mocked API responses. CI runs everything on every pull request.

## Deployment overview

- **Frontend** → Vercel (root `frontend`), production from `main`, previews for pull requests. `/api/*` is rewritten to the backend so auth cookies are first-party.
- **Backend** → Render (root `backend`), deploys from `main` after CI passes; migrations run with `prisma migrate deploy` during the build.
- **Database** → Neon PostgreSQL.

Details: [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md).

## Git workflow

`main` (production) ← `development` (integration) ← `feature/<name>`. Never commit `.env` files, secrets, `node_modules`, build output or local database files.
