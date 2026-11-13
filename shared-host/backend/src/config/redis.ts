import Redis from 'ioredis';
import { config } from './index';
import { logger } from './logger';

let client: Redis | null = null;
let available = false;

export function getRedis(): Redis | null {
  if (client) return client;
  // shared hosting ส่วนใหญ่ไม่มี Redis ให้ — ถ้าไม่ตั้งค่า URL ไว้ ข้ามไปเลยไม่ต้องพยายามต่อ
  if (!config.redisUrl) return null;
  try {
    client = new Redis(config.redisUrl, {
      lazyConnect: false,
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });
    client.on('ready', () => {
      available = true;
      logger.info('Redis connected');
    });
    client.on('error', (err) => {
      if (available) logger.warn(`Redis error: ${err.message}`);
      available = false;
    });
  } catch (err) {
    logger.warn(`Redis init failed: ${(err as Error).message}`);
    client = null;
  }
  return client;
}

/** Cache ที่ไม่ล้มระบบเมื่อ Redis ล่ม (degrade เป็น no-cache) */
export const cache = {
  async get<T>(key: string): Promise<T | null> {
    const r = getRedis();
    if (!r || !available) return null;
    try {
      const raw = await r.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown, ttlSeconds = config.cacheTtl): Promise<void> {
    const r = getRedis();
    if (!r || !available) return;
    try {
      await r.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      /* ignore */
    }
  },

  async invalidate(pattern: string): Promise<void> {
    const r = getRedis();
    if (!r || !available) return;
    try {
      const stream = r.scanStream({ match: pattern, count: 200 });
      for await (const keys of stream as AsyncIterable<string[]>) {
        if (keys.length) await r.del(...keys);
      }
    } catch {
      /* ignore */
    }
  },

  get isAvailable() {
    return available;
  },
};
