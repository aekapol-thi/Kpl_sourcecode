import type { NextFunction, Request, Response } from 'express';
import { cache } from '../config/redis';
import { config } from '../config';

/**
 * Cache สำหรับ GET endpoint — key รวม path + query + ภาษา
 * ถ้า Redis ไม่พร้อมใช้งาน จะข้ามไปเงียบ ๆ
 */
export function cacheGet(ttlSeconds = config.cacheTtl) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') return next();

    // ต้องรวมภาษาไว้ใน key เพราะ response ต่างกันตามภาษา แต่ path/query เหมือนเดิม
    // (ภาษาส่งมาทาง header X-Language ไม่ใช่ query string จึงไม่ปรากฏใน req.originalUrl)
    const key = `api:${req.language}:${req.originalUrl}`;
    const cached = await cache.get<unknown>(key);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    res.setHeader('X-Cache', 'MISS');
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        void cache.set(key, body, ttlSeconds);
      }
      return originalJson(body);
    };
    next();
  };
}

export const invalidateExhibitionCache = () => cache.invalidate('api:*:/api/*');
