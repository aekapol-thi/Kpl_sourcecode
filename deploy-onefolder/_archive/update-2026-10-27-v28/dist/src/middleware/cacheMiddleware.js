"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidateExhibitionCache = void 0;
exports.cacheGet = cacheGet;
const redis_1 = require("../config/redis");
const config_1 = require("../config");
/**
 * Cache สำหรับ GET endpoint — key รวม path + query + ภาษา
 * ถ้า Redis ไม่พร้อมใช้งาน จะข้ามไปเงียบ ๆ
 */
function cacheGet(ttlSeconds = config_1.config.cacheTtl) {
    return async (req, res, next) => {
        if (req.method !== 'GET')
            return next();
        // ต้องรวมภาษาไว้ใน key เพราะ response ต่างกันตามภาษา แต่ path/query เหมือนเดิม
        // (ภาษาส่งมาทาง header X-Language ไม่ใช่ query string จึงไม่ปรากฏใน req.originalUrl)
        const key = `api:${req.language}:${req.originalUrl}`;
        const cached = await redis_1.cache.get(key);
        if (cached) {
            res.setHeader('X-Cache', 'HIT');
            return res.json(cached);
        }
        res.setHeader('X-Cache', 'MISS');
        const originalJson = res.json.bind(res);
        res.json = (body) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                void redis_1.cache.set(key, body, ttlSeconds);
            }
            return originalJson(body);
        };
        next();
    };
}
const invalidateExhibitionCache = () => redis_1.cache.invalidate('api:*:/api/*');
exports.invalidateExhibitionCache = invalidateExhibitionCache;
//# sourceMappingURL=cacheMiddleware.js.map