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
    // ชื่อ database/user บน cPanel มักมี prefix ของ account เอง เช่น cpaneluser_jbics
    host: process.env.DB_HOST ?? 'localhost',
    port: num(process.env.DB_PORT, 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'jbics',
  },

  // Redis ไม่บังคับ — ถ้า host ไม่มีให้ ปล่อย REDIS_URL ว่างไว้ ระบบจะทำงานต่อได้โดยไม่มี cache
  redisUrl: process.env.REDIS_URL ?? '',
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
