"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cache = void 0;
exports.getRedis = getRedis;
const ioredis_1 = __importDefault(require("ioredis"));
const index_1 = require("./index");
const logger_1 = require("./logger");
let client = null;
let available = false;
function getRedis() {
    if (client)
        return client;
    // shared hosting ส่วนใหญ่ไม่มี Redis ให้ — ถ้าไม่ตั้งค่า URL ไว้ ข้ามไปเลยไม่ต้องพยายามต่อ
    if (!index_1.config.redisUrl)
        return null;
    try {
        client = new ioredis_1.default(index_1.config.redisUrl, {
            lazyConnect: false,
            maxRetriesPerRequest: 2,
            retryStrategy: (times) => Math.min(times * 500, 5000),
        });
        client.on('ready', () => {
            available = true;
            logger_1.logger.info('Redis connected');
        });
        client.on('error', (err) => {
            if (available)
                logger_1.logger.warn(`Redis error: ${err.message}`);
            available = false;
        });
    }
    catch (err) {
        logger_1.logger.warn(`Redis init failed: ${err.message}`);
        client = null;
    }
    return client;
}
/** Cache ที่ไม่ล้มระบบเมื่อ Redis ล่ม (degrade เป็น no-cache) */
exports.cache = {
    async get(key) {
        const r = getRedis();
        if (!r || !available)
            return null;
        try {
            const raw = await r.get(key);
            return raw ? JSON.parse(raw) : null;
        }
        catch {
            return null;
        }
    },
    async set(key, value, ttlSeconds = index_1.config.cacheTtl) {
        const r = getRedis();
        if (!r || !available)
            return;
        try {
            await r.set(key, JSON.stringify(value), 'EX', ttlSeconds);
        }
        catch {
            /* ignore */
        }
    },
    async invalidate(pattern) {
        const r = getRedis();
        if (!r || !available)
            return;
        try {
            const stream = r.scanStream({ match: pattern, count: 200 });
            for await (const keys of stream) {
                if (keys.length)
                    await r.del(...keys);
            }
        }
        catch {
            /* ignore */
        }
    },
    get isAvailable() {
        return available;
    },
};
//# sourceMappingURL=redis.js.map