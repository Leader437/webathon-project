# WapsiLoad — Deployment Guide

> Not yet executed. Nothing is deployed until the owner approves Phase 9. All hosts use **free tiers**; no paid plan is to be selected without approval.

## 0. Prerequisites

- GitHub repo `Leader437/webathon-project` with `main` containing passing CI.
- Accounts (owner's): Neon, Render, Vercel — each signed in with GitHub.
- Node 20 locally for running migrations/seeds manually if needed.

## 1. Database — Neon

1. Create project **wapsiload** (Postgres 16, region AWS Asia Pacific (Singapore) `ap-southeast-1`).
2. Default branch `main` = production. Create branch `dev` for local development.
3. From *Connection details* copy for the `main` branch:
   - **Pooled** connection string → `DATABASE_URL` (append `&pgbouncer=true&connect_timeout=15`).
   - **Direct** connection string → `DIRECT_URL`.
4. Do not paste these anywhere except Render's environment settings (and your local `.env` for the `dev` branch).

## 2. Backend — Render

1. Render → **New → Blueprint** → select the repo (uses `render.yaml`), or **New → Web Service** with:
   - Root directory `backend`, runtime Node, plan **Free**, region Singapore, branch `main`.
   - Build: `npm ci && npx prisma generate && npm run build && npx prisma migrate deploy`
   - Start: `node dist/main.js`
   - Health check path: `/api/health`
   - Auto-deploy: **After CI checks pass**.
2. Environment variables (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)): `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET` (generate), `CORS_ORIGINS=https://<vercel-domain>`, `PUBLIC_APP_URL=https://<vercel-domain>`, `TRUST_PROXY=true`.
3. Deploy. The build applies migrations to Neon. Verify `https://<service>.onrender.com/api/health` → `{"status":"ok","db":"up"}`.
4. Seed cities once (Render Shell is not on the free plan, so run locally against production with care):
   ```bash
   cd backend
   DATABASE_URL="<prod pooled>" DIRECT_URL="<prod direct>" npx prisma db seed
   ```
   Set `SEED_DEMO_DATA=true` only for a demo environment.

## 3. Frontend — Vercel

1. `frontend/vercel.json` already rewrites `/api/*` to `https://wapsiload-api.onrender.com`; change it there if the Render service is renamed.
2. Vercel → **Add New Project** → import repo → Root directory `frontend`, preset Vite, build `npm run build`, output `dist`, install `npm ci`.
3. Environment variable: `VITE_API_BASE_URL=/api`.
4. Enable "Skip deployments when there are no changes to the root directory".
5. Deploy. Note the production domain (e.g. `wapsiload.vercel.app`) and make sure Render's `CORS_ORIGINS` and `PUBLIC_APP_URL` match it; redeploy backend if changed.

## 4. Domain, CORS & cookies

- Browser traffic goes only to the Vercel domain; `/api/*` is proxied to Render, so cookies are first-party and host-only on the Vercel domain. No cookie `Domain` attribute is set.
- `CORS_ORIGINS` still lists the Vercel domain (and `http://localhost:5173` for dev) for any direct calls; credentials allowed only for listed origins.
- Custom domain (optional): add in Vercel; update `CORS_ORIGINS` and `PUBLIC_APP_URL`; no backend domain change needed.

## 5. Database migration procedure (every release)

1. Developer creates migration locally: `npx prisma migrate dev --name <change>` (against Neon `dev`).
2. Migration SQL is reviewed in the PR; CI applies it to a fresh database.
3. Before risky migrations: create a Neon branch from production (`backup-YYYYMMDD`) as a restore point.
4. Merge to `main` → Render build runs `prisma migrate deploy` against `DIRECT_URL`.
5. Migrations must be backward-compatible with the running version (add columns nullable → backfill → enforce in a later release).

## 6. Post-deploy verification checklist

- [ ] `/api/health` ok through both Render URL and `https://<vercel>/api/health`
- [ ] Register + login set cookies (DevTools → Application → Cookies: httpOnly, Secure)
- [ ] Refresh works after 15 minutes idle
- [ ] Post trip → search from another account → request → accept → load bar updates
- [ ] Public tracking link opens in a private window without login
- [ ] Delivery with code + photo; photo visible on tracking page
- [ ] Mobile Safari + Chrome Android pass the above
- [ ] Record URLs in PROJECT_STATUS.md and README.md

## 7. Demo-day notes

- Render free instances sleep after ~15 minutes idle. Open `/api/health` 2–3 minutes before presenting.
- Keep two browser profiles logged in (carrier and shipper) plus a private window for the receiver's tracking link.
