/**
 * Centralised, validated configuration. Read once at startup; the process
 * exits with a clear message if a required variable is missing or invalid.
 */
export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  isProd: boolean;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  jwtTtl: string;
  corsOrigins: string[];
  publicAppUrl: string;
  /** false, or how many proxies in front of the API to trust. */
  trustProxy: false | number;
  commissionBps: number;
  roadDistanceFactor: number;
  maxUploadBytes: number;
  bcryptRounds: number;
  authRateLimit: number;
  /** Requests per minute per signed-in user, or per IP for visitors. */
  rateLimit: number;
  enableSwagger: boolean;
  logLevel: 'error' | 'warn' | 'info' | 'debug';
  /** Where carriers send platform dues; null fields are shown as "ask support". */
  payTo: {
    accountTitle: string | null;
    easypaisa: string | null;
    jazzcash: string | null;
  };
}

let cached: AppConfig | null = null;

function int(
  name: string,
  def: number,
  min: number,
  max: number,
  errors: string[],
): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return def;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) {
    errors.push(`${name} must be a number between ${min} and ${max}`);
    return def;
  }
  return n;
}

export function loadConfig(): AppConfig {
  const errors: string[] = [];
  const env = process.env;

  const nodeEnv = (env.NODE_ENV ?? 'development') as AppConfig['nodeEnv'];
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    errors.push('NODE_ENV must be development, test or production');
  }
  const databaseUrl = env.DATABASE_URL ?? '';
  if (!/^postgres(ql)?:\/\//.test(databaseUrl))
    errors.push('DATABASE_URL must be a postgresql:// URL');
  const jwtSecret = env.JWT_ACCESS_SECRET ?? '';
  if (jwtSecret.length < 32)
    errors.push('JWT_ACCESS_SECRET must be at least 32 characters');

  const corsOrigins = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (corsOrigins.length === 0)
    errors.push('CORS_ORIGINS must list at least one origin');
  if (corsOrigins.includes('*'))
    errors.push(
      'CORS_ORIGINS must not be "*" (cookies require explicit origins)',
    );

  const publicAppUrl = env.PUBLIC_APP_URL ?? '';
  if (!/^https?:\/\//.test(publicAppUrl))
    errors.push('PUBLIC_APP_URL must be an http(s) URL');

  const logLevel = (env.LOG_LEVEL ?? 'info') as AppConfig['logLevel'];
  if (!['error', 'warn', 'info', 'debug'].includes(logLevel))
    errors.push('LOG_LEVEL must be error|warn|info|debug');

  const roadDistanceFactor = Number(env.ROAD_DISTANCE_FACTOR ?? '1.2');
  if (
    !Number.isFinite(roadDistanceFactor) ||
    roadDistanceFactor < 1 ||
    roadDistanceFactor > 3
  ) {
    errors.push('ROAD_DISTANCE_FACTOR must be between 1 and 3');
  }

  // "true" means one proxy; a number says how many.
  const proxyRaw =
    env.TRUST_PROXY || (nodeEnv === 'production' ? 'true' : 'false');
  let trustProxy: false | number = false;
  if (proxyRaw === 'true') trustProxy = 1;
  else if (/^[1-9]$/.test(proxyRaw)) trustProxy = Number(proxyRaw);
  else if (proxyRaw !== 'false' && proxyRaw !== '0')
    errors.push('TRUST_PROXY must be true, false or a number from 1 to 9');

  const cfg: AppConfig = {
    nodeEnv,
    isProd: nodeEnv === 'production',
    port: int('PORT', 3000, 1, 65535, errors),
    databaseUrl,
    jwtSecret,
    jwtTtl: env.JWT_ACCESS_TTL || '7d',
    corsOrigins,
    publicAppUrl: publicAppUrl.replace(/\/+$/, ''),
    trustProxy,
    commissionBps: int('PLATFORM_COMMISSION_BPS', 500, 0, 5000, errors),
    roadDistanceFactor,
    maxUploadBytes: int('MAX_UPLOAD_BYTES', 1048576, 1024, 1048576, errors),
    bcryptRounds: int('BCRYPT_ROUNDS', 12, 8, 15, errors),
    authRateLimit: int('AUTH_RATE_LIMIT', 10, 1, 100000, errors),
    rateLimit: int('RATE_LIMIT', 300, 10, 1000000, errors),
    enableSwagger:
      (env.ENABLE_SWAGGER ?? (nodeEnv === 'production' ? 'false' : 'true')) ===
      'true',
    logLevel,
    payTo: {
      accountTitle: env.PAYMENT_ACCOUNT_TITLE?.trim() || null,
      easypaisa: env.PAYMENT_EASYPAISA_NUMBER?.trim() || null,
      jazzcash: env.PAYMENT_JAZZCASH_NUMBER?.trim() || null,
    },
  };

  if (errors.length) {
    throw new Error(
      `Invalid environment configuration:\n  - ${errors.join('\n  - ')}`,
    );
  }
  return cfg;
}

export function config(): AppConfig {
  if (!cached) cached = loadConfig();
  return cached;
}
