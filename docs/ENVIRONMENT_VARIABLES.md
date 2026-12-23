# WapsiLoad — Environment Variables

Placeholder values only. Real values live in: local `.env` files (git-ignored), Render environment settings (backend), Vercel project settings (frontend). Each app commits a `.env.example`.

Backend variables are validated at startup; the process exits with a clear message if a required variable is missing or invalid.

## Backend (`backend/.env`, Render)

| Variable | Required | Secret | Example placeholder | Purpose |
|---|:-:|:-:|---|---|
| `NODE_ENV` | ✓ | No | `development` | `development` \| `test` \| `production` — toggles secure cookies, Swagger, log format |
| `PORT` | – | No | `3000` | HTTP port (Render injects its own) |
| `DATABASE_URL` | ✓ | **Yes** | `postgresql://USER:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/wapsiload?sslmode=require&pgbouncer=true&connect_timeout=15` | Pooled Neon connection used by the app |
| `DIRECT_URL` | ✓ | **Yes** | `postgresql://USER:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/wapsiload?sslmode=require` | Direct Neon connection for `prisma migrate` |
| `JWT_ACCESS_SECRET` | ✓ | **Yes** | `replace-with-64-random-chars` | Signs access JWTs (≥ 32 chars enforced) |
| `JWT_ACCESS_TTL` | – | No | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | – | No | `7` | Refresh token lifetime (opaque random token, stored hashed) |
| `CORS_ORIGINS` | ✓ | No | `http://localhost:5173,https://wapsiload.vercel.app` | Comma-separated allowed origins (direct calls; proxied calls are same-origin) |
| `PUBLIC_APP_URL` | ✓ | No | `https://wapsiload.vercel.app` | Used to build tracking links `PUBLIC_APP_URL/track/<token>` |
| `TRUST_PROXY` | – | No | `true` | How many proxies to trust for the client IP: `true` means one, or a number 1–9. Default: `true` in production |
| `AUTH_RATE_LIMIT` | – | No | `10` | Login, register and password requests per minute (Render uses 60) |
| `RATE_LIMIT` | – | No | `300` | All other requests per minute, per signed-in user (per IP for visitors) |
| `PLATFORM_COMMISSION_BPS` | – | No | `500` | Commission in basis points (500 = 5 %) — subject to Q1 |
| `ROAD_DISTANCE_FACTOR` | – | No | `1.2` | Multiplier from great-circle to estimated road distance |
| `PAYMENT_ACCOUNT_TITLE` | – | No | — | Account holder name carriers see on the Dues page |
| `PAYMENT_EASYPAISA_NUMBER` | – | No | — | Easypaisa number carriers pay dues to (blank: "Ask WapsiLoad support") |
| `PAYMENT_JAZZCASH_NUMBER` | – | No | — | JazzCash number carriers pay dues to |
| `MAX_UPLOAD_BYTES` | – | No | `1048576` | Max delivery photo size |
| `BCRYPT_ROUNDS` | – | No | `12` | Password hashing cost |
| `ENABLE_SWAGGER` | – | No | `true` | Serve `/api/docs` (default off in production) |
| `LOG_LEVEL` | – | No | `info` | `error` \| `warn` \| `info` \| `debug` |
| `SEED_DEMO_DATA` | – | No | `false` | When `true`, `prisma db seed` also inserts demo users/trucks/trips |
| `ADMIN_PHONE` | – | No (seed only) | – | When set with `ADMIN_PASSWORD`, `prisma db seed` creates the admin-panel account. Never overwrites an existing account; fails if the number belongs to a shipper/carrier |
| `ADMIN_PASSWORD` | ✅ secret | No (seed only) | – | 12–72 chars with a letter and a digit. Pass it on the command line for one seed run; do not store it in Render |
| `ADMIN_NAME` | – | No (seed only) | `WapsiLoad Admin` | Display name of the admin account |

## Frontend (`frontend/.env`, Vercel)

All `VITE_*` variables are embedded in the browser bundle and are therefore **public**. Never put secrets here.

| Variable | Required | Secret | Example placeholder | Purpose |
|---|:-:|:-:|---|---|
| `VITE_API_BASE_URL` | – | No (public) | `/api` | API base path. Default `/api` (Vite proxy locally, Vercel rewrite in production) |
| `VITE_ENABLE_MSW` | – | No (public) | `false` | `true` = serve the in-memory mock API (MSW) in `npm run dev`. Only honoured in dev builds; production builds never include the mocks. `npm run dev:mock` (`vite --mode mock`) enables mocks without setting this. |
| `DEV_API_PROXY_TARGET` | – | No (build-time only, not exposed) | `http://localhost:3000` | Read by `vite.config.ts` for the local `/api` proxy |

## CI (GitHub Actions)

Defined inline in the workflow; non-sensitive, CI-only values:

| Variable | Value | Purpose |
|---|---|---|
| `TEST_DATABASE_URL`, `DATABASE_URL`, `DIRECT_URL` | `postgresql://postgres@localhost:5432/wapsiload_test` | Throwaway Postgres container, no password |

The e2e setup file sets the rest itself. No GitHub repository secrets are needed.

Vercel provides `VERCEL_PROJECT_PRODUCTION_URL` at build time; the frontend build uses it for the link-preview image. Nothing to set.

## Where each value is set

| Environment | Backend | Frontend |
|---|---|---|
| Local | `backend/.env` (copy of `.env.example`, Neon `dev` branch URLs) | `frontend/.env` (optional) |
| CI | workflow `env:` | workflow `env:` |
| Production | Render → Environment | Vercel → Settings → Environment Variables |
