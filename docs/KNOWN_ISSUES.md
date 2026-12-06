# WapsiLoad — Known Issues, Limitations & Workarounds

No application code exists yet, so there are no bugs. The items below are **known limitations of the planned design** and risks to track.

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
