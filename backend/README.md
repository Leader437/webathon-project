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
