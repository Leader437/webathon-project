# WapsiLoad — Known Issues, Limitations & Workarounds

Items KI-1 – KI-9 are **known limitations of the design**. KI-10 onwards are open items in the built frontend.

| ID | Type | Description | Impact | Workaround / plan |
|---|---|---|---|---|
| KI-1 | Hosting limit | Render free web services sleep after ~15 min idle; first request takes ~30–60 s. | Slow first load, risk during demo. | UI shows a "server waking up" message after 4 s; ping `/api/health` before demos. |
| KI-2 | Hosting limit | Neon free tier: 0.5 GB storage; compute auto-suspends when idle (short wake delay). | Limits number of stored delivery photos (≤ 1 MB each). | Client-side compression; monitor size; move photos to object storage if needed (ADR-005). |
| KI-3 | Design limitation | Capacity is trip-wide, not per segment (ADR-006). | Space freed at an intermediate drop cannot be resold. | OPT-2 segment-aware capacity later. |
| KI-4 | Design limitation | Distances and full-truck costs are estimates (haversine × factor, constant per-km rates). | Savings figures are approximate. | Always labelled "estimated"; constants configurable. |
| KI-5 | Security limitation | Phone numbers are not verified (no SMS) — pending Q2. | Fake accounts possible. | Ratings + completed-shipment counts; optional admin verification (OPT-1). |
| KI-6 | Architecture | Vercel preview deployments proxy to the production backend. | Testing on previews touches production data. | Use demo accounts on previews; optional separate Render staging service later. |
| KI-7 | Architecture | Client IP seen by the API comes via Vercel and Render proxies. | Rate limiting per IP may be less precise. | `trust proxy` + `X-Forwarded-For`; per-user limits on sensitive endpoints. |
| KI-8 | Product | No online payments (pending Q1); commission is recorded, not collected. | Business model not enforced in MVP. | OPT-6. |
| KI-9 | Product | Location check-ins are manual/city-level, not continuous GPS. | Tracking granularity is per check-in. | Geolocation-assisted check-in to nearest city. |
| KI-10 | Frontend / mock | Mock mode (`npm run dev:mock`) keeps data in memory: a full page reload resets trips and shipments (the login survives via sessionStorage). Delivery-proof photos are not served by the mock. | Demo data is lost on reload in mock mode only. | Navigate inside the app; the real backend persists everything. |
| KI-11 | Frontend | Not yet run against the real backend (`feature/backend`). Contract drift is possible. | Integration bugs may appear. | Phase 5: run `npm run dev` with the backend on :3000 and walk J1–J6. |
| KI-12 | Frontend testing | No Playwright e2e suite (deadline). Coverage = Vitest: LoadBar, OtpInput, login + route guards, full booking lifecycle (accept, capacity, OTP, delivery) against the mock. | Browser-level regressions caught only by manual checks. | Add Playwright for J1–J6 after the MVP. |
| KI-13 | Frontend | Urdu city names use the system Nastaliq/Naskh font; no self-hosted Noto Nastaliq subset. | Urdu may render in a different face per device. | Add a subset `@font-face` later. |
| KI-14 | Frontend | Photo compression and the cold-start hint are built but unverified on a real phone camera / a sleeping Render instance. | Edge cases may show up in the demo. | Check both on the deployed build. |
| KI-15 | Tooling | Linter is oxlint (template default), not ESLint. 7 warnings remain: React Fast Refresh `only-export-components` (router, Button, Toast, States) and React Compiler `incompatible-library` for RHF `watch()` (3 forms). | None at runtime. | Accepted; split files if Fast Refresh misbehaves. |
| KI-16 | Deploy | ~~`frontend/vercel.json` pointed `/api/*` at a placeholder host.~~ **Resolved:** now `wapsiload-api.onrender.com`. | — | — |
| KI-17 | Admin panel | Mock mode (`npm run dev:mock`) has no admin handlers; the admin panel needs the real backend. | `/admin` shows an error in mock mode. | Run against the backend (local or Render). |
| KI-18 | Admin panel | Admin accounts are created only by the seed (`ADMIN_PHONE`/`ADMIN_PASSWORD`); there is no in-panel admin management or 2FA. Suspending a user does not cancel their open trips or shipments. | One shared admin login per person must be created by hand. | Cancel the user's trips/shipments from the panel when suspending; add admin invites + 2FA later. |
