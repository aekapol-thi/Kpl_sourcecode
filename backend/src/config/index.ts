import dotenv from 'dotenv';

dotenv.config();

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  port: num(process.env.PORT, 5000),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  db: {
    host: process.env.PGHOST ?? 'localhost',
    port: num(process.env.PGPORT, 5432),
    user: process.env.PGUSER ?? 'jbics',
    password: process.env.PGPASSWORD ?? 'jbics',
    database: process.env.PGDATABASE ?? 'jbics',
  },

  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  cacheTtl: num(process.env.CACHE_TTL_SECONDS, 3600),

  byteplus: {
    apiUrl: process.env.BYTEPLUS_API_URL ?? '',
    apiKey: process.env.BYTEPLUS_API_KEY ?? '',
    model: process.env.BYTEPLUS_MODEL ?? '',
    timeoutMs: num(process.env.BYTEPLUS_TIMEOUT_MS, 20000),
    get enabled() {
      return Boolean(process.env.BYTEPLUS_API_URL && process.env.BYTEPLUS_API_KEY);
    },
  },

  rateLimit: {
    publicPerMin: num(process.env.RATE_LIMIT_PUBLIC_PER_MIN, 100),
    chatPerMin: num(process.env.RATE_LIMIT_CHAT_PER_MIN, 10),
  },

  logLevel: process.env.LOG_LEVEL ?? 'info',
};

export const SUPPORTED_LANGUAGES = ['th', 'en', 'zh'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'th';
