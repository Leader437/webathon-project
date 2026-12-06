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
