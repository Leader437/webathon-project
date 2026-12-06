import { loadConfig } from './env';

describe('loadConfig', () => {
  const base = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://u:p@host/db',
    JWT_ACCESS_SECRET: 'x'.repeat(32),
    CORS_ORIGINS: 'https://a.example',
    PUBLIC_APP_URL: 'https://a.example/',
  };
  let saved: NodeJS.ProcessEnv;
  beforeEach(() => {
    saved = process.env;
    process.env = { ...base };
  });
  afterEach(() => {
    process.env = saved;
  });

  it('accepts a valid production config with safe defaults', () => {
    const c = loadConfig();
    expect(c.isProd).toBe(true);
    expect(c.trustProxy).toBe(true);
    expect(c.enableSwagger).toBe(false);
    expect(c.publicAppUrl).toBe('https://a.example');
    expect(c.jwtTtl).toBe('7d');
  });

  it('lists every problem at once', () => {
    process.env = { NODE_ENV: 'production', CORS_ORIGINS: '*' };
    expect(() => loadConfig()).toThrow(
      /DATABASE_URL[\s\S]*JWT_ACCESS_SECRET[\s\S]*CORS_ORIGINS[\s\S]*PUBLIC_APP_URL/,
    );
  });

  it('rejects out-of-range numbers', () => {
    process.env = { ...base, BCRYPT_ROUNDS: '4' };
    expect(() => loadConfig()).toThrow(/BCRYPT_ROUNDS/);
  });
});
