# WapsiLoad — CI/CD Architecture

## 1. Principles

- One repository, two independently deployed apps. Each host builds only its own root directory.
- **GitHub Actions verifies; Vercel and Render deploy.** Hosts use their native GitHub integrations (no deploy tokens stored in GitHub), and production deploys only from `main`.
- `main` is protected: changes arrive by pull request from `development` with CI green.
- No Docker (per project rules). CI uses a Postgres **service container** only to run backend e2e tests; the application itself is not containerised.

## 2. Branch strategy

| Branch | Purpose | CI | Deploys |
|---|---|---|---|
| `feature/<name>` | One feature/fix | On PR to `development` | Vercel preview (frontend) |
| `development` | Integration & testing | On push and PR | Vercel preview |
| `main` | Production-ready | On push and PR | Vercel production + Render production (after CI passes) |

Commit messages: imperative, scoped — e.g. `feat(shipments): reserve capacity atomically on accept`, `fix(auth): rotate refresh token family on reuse`, `docs: update checklist`.

## 3. Pipeline overview

```mermaid
flowchart TD
  dev[Developer pushes feature/*] --> pr[PR → development]
  pr --> ci1[GitHub Actions CI]
  pr --> vprev[Vercel preview deploy]
  ci1 -->|green| merge1[Merge to development]
  merge1 --> pr2[PR development → main]
  pr2 --> ci2[CI]
  ci2 -->|green + review| merge2[Merge to main]
  merge2 --> ci3[CI on main]
  merge2 --> vprod[Vercel production build<br/>root: frontend]
  ci3 -->|checks pass| rprod[Render deploy<br/>root: backend<br/>build → prisma migrate deploy]
  rprod --> neon[(Neon production)]
```

## 4. GitHub Actions — `.github/workflows/ci.yml` (built)

_The workflow file is the reference. It uses the Node version in `.nvmrc`, and Postgres without a password. Render waits for it only if auto-deploy is set to "After CI checks pass" in its dashboard._

Triggers: `pull_request` (to `development`, `main`), `push` (to `development`, `main`). Concurrency group per ref cancels superseded runs. Node 20 with npm cache keyed per lockfile.

Jobs (run in parallel):

**`frontend`** (working-directory `frontend`)
1. `npm ci`
2. `npm run lint`
3. `npm run typecheck` (`tsc -b --noEmit`)
4. `npm run test -- --run` (Vitest + RTL + MSW)
5. `npm run build`

**`backend`** (working-directory `backend`)
1. `npm ci`
2. `npx prisma generate`
3. `npm run lint`
4. `npm run typecheck`
5. `npm run test` (unit)
6. `npm run build`

**`backend-e2e`** (needs: none; runs in parallel)
- `services.postgres`: `postgres:16`, env `POSTGRES_PASSWORD=postgres`, health-checked, port 5432.
- Env: `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/wapsiload_test`, `DIRECT_URL` same, `JWT_ACCESS_SECRET=ci-only-not-a-secret`, `NODE_ENV=test`.
- Steps: `npm ci` → `npx prisma migrate deploy` (proves migrations apply from zero) → `npm run test:e2e`.

No secrets are needed for CI; CI-only values are non-sensitive placeholders.

Optional later: `playwright.yml` smoke tests against the Vercel preview URL.

## 5. Vercel (frontend)

| Setting | Value |
|---|---|
| Framework preset | Vite |
| Root directory | `frontend` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 24.x (matches root `.nvmrc`) |
| Production branch | `main` |
| Skip unaffected builds | Enabled ("only build if root directory changed") |
| Env vars | `VITE_API_BASE_URL=/api` (all environments) |

`frontend/vercel.json`:
```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://wapsiload-api.onrender.com/api/:path*" },
    { "source": "/((?!api/).*)", "destination": "/index.html" }
  ],
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/track/(.*)", "headers": [{ "key": "X-Robots-Tag", "value": "noindex" }] }
  ]
}
```
The Render URL is public (not a secret), so hard-coding it in `vercel.json` is acceptable. Preview deployments proxy to the same backend (acceptable for this project; see KNOWN_ISSUES).

## 6. Render (backend)

`render.yaml` (Blueprint, planned):
```yaml
services:
  - type: web
    name: wapsiload-api
    runtime: node
    plan: free
    rootDir: backend
    region: singapore
    branch: main
    buildCommand: npm ci && npx prisma generate && npm run build && npx prisma migrate deploy
    startCommand: node dist/main.js
    healthCheckPath: /api/health
    autoDeployTrigger: checksPass
    buildFilter:
      paths: ["backend/**"]
    envVars:
      - key: NODE_ENV
        value: production
      - key: DATABASE_URL
        sync: false
      - key: DIRECT_URL
        sync: false
      - key: JWT_ACCESS_SECRET
        generateValue: true
      - key: CORS_ORIGINS
        sync: false
      - key: PUBLIC_APP_URL
        sync: false
```
- `autoDeployTrigger: checksPass` → Render waits for GitHub checks on the commit before deploying.
- Migrations run in the build step because Render's pre-deploy command is not available on the free plan; migrations must therefore be backward-compatible (expand/contract).
- Region: Singapore (closest Render region to Pakistan).

## 7. Neon (database)

- Project `wapsiload`, region closest available to Render Singapore (AWS `ap-southeast-1`).
- Branches: `main` (production), `dev` (local development). CI uses its own ephemeral Postgres container, not Neon.
- Render receives the pooled URL as `DATABASE_URL` and the direct URL as `DIRECT_URL`.

## 8. Deployment triggers summary

| Event | CI | Vercel | Render |
|---|---|---|---|
| Push to `feature/*` (with PR) | ✓ | Preview | — |
| Push to `development` | ✓ | Preview | — |
| Merge to `main` touching `frontend/**` | ✓ | **Production** | — |
| Merge to `main` touching `backend/**` | ✓ | skipped | **Production after checks pass** |
| Docs-only change | ✓ (fast) | skipped | skipped |

## 9. Rollback

- Frontend: Vercel "Promote previous deployment" (instant).
- Backend: Render "Rollback to previous deploy". If a migration was applied, restore by forward-fix migration or from a Neon branch created before the release.
