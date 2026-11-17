import { config as loadEnv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// `neon deploy` writes generated local service variables to the repository
// root. Hosted environments provide their variables directly, so these files
// remain optional and never override explicitly supplied deployment values.
const configDir = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: resolve(configDir, '../../../.env.local') });
loadEnv({ path: resolve(configDir, '../../.env') });

// Treat blank values and the .env.example placeholder as "not set".
const clean = (value) =>
  typeof value === 'string' && (value.trim() === '' || value.startsWith('replace_with') || value.startsWith('your_'))
    ? undefined
    : value;

const raw = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, clean(v)]));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  AUTH_TOKEN_SECRET: z.string().min(32).default('local-development-only-change-this-secret'),

  // Comma-separated list of allowed browser origins, e.g. "http://localhost:5173,https://app.example.com"
  CLIENT_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),

  // Upstox API credentials
  UPSTOX_ACCESS_TOKEN: z.string().optional(),
  UPSTOX_BASE_URL: z.string().url().default('https://api.upstox.com/v2'),
  UPSTOX_TIMEOUT_MS: z.coerce.number().int().min(1000).default(10_000),

  // Private ML service; the browser never calls this address directly.
  ML_SERVICE_URL: z.string().url().default('http://127.0.0.1:8001'),
  ML_SERVICE_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30_000),

  // Default exchange for Upstox (e.g. NSE_EQ, BSE_EQ)
  DEFAULT_EXCHANGE: z.string().default('NSE_EQ'),

  QUOTE_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(60),
  TIMESERIES_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(300),
  SEARCH_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(3600),

  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(120),
  // Number of reverse-proxy hops in front of the app (0 = none). Needed for correct client IPs.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  // Used only by the legacy seed script; authenticated requests use the signed-in account.
  DEFAULT_USER_EMAIL: z.string().email().default('demo@stockanalyzer.local'),
});

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(env)'}: ${i.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${problems}`);
  process.exit(1);
}

const e = parsed.data;

if (e.NODE_ENV === 'production' && !e.UPSTOX_ACCESS_TOKEN) {
  console.error('UPSTOX_ACCESS_TOKEN is required when NODE_ENV=production');
  process.exit(1);
}
if (e.NODE_ENV === 'production' && e.AUTH_TOKEN_SECRET === 'local-development-only-change-this-secret') {
  console.error('AUTH_TOKEN_SECRET must be set when NODE_ENV=production');
  process.exit(1);
}

export const env = Object.freeze({
  ...e,
  isProduction: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  clientOrigins: e.CLIENT_ORIGIN.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean),
  defaultExchange: e.DEFAULT_EXCHANGE?.trim().toUpperCase() || 'NSE_EQ',
});
