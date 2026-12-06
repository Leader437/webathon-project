# WapsiLoad API (backend)

NestJS + Prisma + PostgreSQL (Neon). Contract: [../docs/API_CONTRACT.md](../docs/API_CONTRACT.md). Status, design notes and env changes: [../docs/BACKEND_LOG.md](../docs/BACKEND_LOG.md).

```bash
cp .env.example .env          # fill DATABASE_URL (pooled), DIRECT_URL (direct), JWT_ACCESS_SECRET
npm install
npx prisma migrate deploy
npx prisma db seed            # cities (+ demo data when SEED_DEMO_DATA=true)
npm run start:dev             # http://localhost:3000/api
```

| Command | Purpose |
|---|---|
| `npm run start:dev` | API with watch mode |
| `npm run build` / `npm run start:prod` | Production build / run `dist/main.js` |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm test` | Unit tests |
| `npm run test:e2e` | E2E tests — local Postgres `wapsiload_test` only (non-local hosts are refused) |
| `npx prisma migrate dev --name <change>` | Create + apply a migration |

## Admin panel account

The admin panel (`/admin` in the frontend, `/api/admin/*` here) needs an account with role `ADMIN`. Sign-up can never create one; the seed does, from environment variables you pass for a single run:

```bash
ADMIN_PHONE=03XXXXXXXXX ADMIN_PASSWORD='<12+ chars, letters and digits>' ADMIN_NAME='Your Name' npx prisma db seed
```

It never overwrites an existing account and stops with an error if the number already belongs to a shipper or carrier. For the deployed database run it from your machine with `DATABASE_URL`/`DIRECT_URL` pointing at Neon (the seed only adds rows; it never deletes). Do not keep `ADMIN_PASSWORD` in Render or in `.env`.
