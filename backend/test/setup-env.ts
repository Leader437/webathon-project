/**
 * E2E tests run ONLY against a local, disposable database (TEST_DATABASE_URL,
 * default postgresql://localhost:5432/wapsiload_test). They truncate tables, so
 * any non-local host is refused outright — never point this at Neon.
 */
const url =
  process.env.TEST_DATABASE_URL ??
  `postgresql://${process.env.USER ?? 'postgres'}@localhost:5432/wapsiload_test`;
const host = new URL(url).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
  throw new Error(
    `Refusing to run e2e tests against non-local database host "${host}"`,
  );
}
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET =
  'e2e-only-secret-not-used-anywhere-else-0123456789';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.PUBLIC_APP_URL = 'http://localhost:5173';
process.env.BCRYPT_ROUNDS = '8';
process.env.AUTH_RATE_LIMIT = '1000';
