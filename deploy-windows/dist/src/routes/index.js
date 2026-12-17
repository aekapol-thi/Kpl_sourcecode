"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.router = void 0;
const express_1 = require("express");
const ex = __importStar(require("../controllers/exhibitionController"));
const chat = __importStar(require("../controllers/chatController"));
const misc = __importStar(require("../controllers/miscController"));
const errorHandler_1 = require("../middleware/errorHandler");
const cacheMiddleware_1 = require("../middleware/cacheMiddleware");
const rateLimit_1 = require("../middleware/rateLimit");
const db_1 = require("../config/db");
const redis_1 = require("../config/redis");
const response_1 = require("../utils/response");
const admin_1 = require("./admin");
const visitCtl = __importStar(require("../controllers/visitController"));
const surveyCtl = __importStar(require("../controllers/surveyController"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const settingsService_1 = require("../services/settingsService");
const contentSync_1 = require("../services/contentSync");
const homeContentService_1 = require("../services/homeContentService");
const newsService = require("../services/newsService");
const requireAdmin_1 = require("../middleware/requireAdmin");
exports.router = (0, express_1.Router)();
// ---------- health ----------
exports.router.get('/health', async (_req, res) => {
    const dbUp = await (0, db_1.checkDbConnection)();
    const s = await (0, settingsService_1.getAiSettings)();
    return res.status(dbUp ? 200 : 503).json({
        status: dbUp ? 'ok' : 'degraded',
        db: dbUp ? 'up' : 'down',
        redis: redis_1.cache.isAvailable ? 'up' : 'down',
        ai: (0, settingsService_1.aiReady)(s) ? 'configured' : 'not_configured',
        // ข้อมูลเชื่อมต่อ BytePlus ครบ (ใช้แปลภาษาได้ แม้ปิดแชท)
        translate: (0, settingsService_1.aiCredentialsReady)(s) ? 'ready' : 'not_ready',
        uptime_seconds: Math.round(process.uptime()),
        // ถ้าอัปเดตฐานข้อมูลตอนเริ่มระบบล้มเหลว จะเห็นสาเหตุที่นี่
        sync_error: contentSync_1.syncState.error,
    });
});
// ---------- admin portal (rate limit ของตัวเอง) ----------
exports.router.use('/admin', admin_1.adminRouter);
// นับผู้เข้าชม: จำกัดต่อ IP กันการยิงเพิ่มยอดรัว ๆ (ยังนับผู้ชมจริงหลายคนหลัง NAT เดียวกันได้ เพราะแยกตาม visitor_id)
const visitLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60_000,
    limit: 40,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
});
exports.router.post('/visits/hit', visitLimiter, (0, errorHandler_1.asyncHandler)(visitCtl.hit));
// ส่งแบบสอบถาม: จำกัดต่อ IP (60 ครั้ง/10 นาที — ผู้ตอบหลายคนหลัง NAT/wifi เดียวกัน เช่น ทั้งห้องเรียน ยังตอบพร้อมกันได้)
const surveyLimiter = (0, express_rate_limit_1.default)({
    windowMs: 10 * 60_000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'ส่งแบบสอบถามถี่เกินไป กรุณารอสักครู่' } },
});
exports.router.post('/survey/responses', surveyLimiter, (0, errorHandler_1.asyncHandler)(surveyCtl.submit));
// ตารางคะแนนเกม (10 อันดับ): ส่งคะแนนจำกัดต่อ IP 30 ครั้ง/10 นาที
const gameScores = require("../services/gameScoreService");
const gameLimiter = (0, express_rate_limit_1.default)({
    windowMs: 10 * 60_000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'ส่งคะแนนถี่เกินไป กรุณารอสักครู่' } },
});
exports.router.post('/games/:game/scores', gameLimiter, (0, errorHandler_1.asyncHandler)(async (req, res) => (0, response_1.ok)(res, await gameScores.submitScore(req.params.game, req.body, req.ip), undefined, 201)));
exports.router.get('/games/:game/leaderboard', (0, errorHandler_1.asyncHandler)(async (req, res) => (0, response_1.ok)(res, await gameScores.leaderboard(req.params.game, String(req.query.level ?? '')))));
exports.router.use(rateLimit_1.publicLimiter);
exports.router.get('/survey', (0, errorHandler_1.asyncHandler)(surveyCtl.publicSurvey));
exports.router.get('/visits/summary', (0, errorHandler_1.asyncHandler)(visitCtl.publicSummary));
// ---------- exhibitions & rooms ----------
// เนื้อหาประวัติบนหน้าแรก (ไม่ผ่าน cache เพราะ Admin แก้ไขแล้วต้องเห็นทันที)
exports.router.get('/home/history', (0, errorHandler_1.asyncHandler)(async (_req, res) => (0, response_1.ok)(res, (await (0, homeContentService_1.getHomeHistory)()).content)));
exports.router.get('/news', (0, cacheMiddleware_1.cacheGet)(300), (0, errorHandler_1.asyncHandler)(async (_req, res) => (0, response_1.ok)(res, await newsService.listNews())));
exports.router.get('/exhibitions', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.listExhibitions));
exports.router.get('/exhibitions/:id', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getExhibition));
exports.router.get('/exhibitions/:id/hotspots', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getExhibitionHotspots));
exports.router.get('/exhibitions/:id/exhibits', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getExhibitionExhibits));
exports.router.get('/rooms/:id', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getRoom));
exports.router.get('/rooms/:id/exhibits', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getRoomExhibits));
// ---------- exhibits & hotspots ----------
exports.router.get('/exhibits/search', (0, errorHandler_1.asyncHandler)(ex.search));
exports.router.get('/exhibits/:id', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getExhibit));
exports.router.get('/exhibits/:id/hotspots', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getExhibitHotspots));
exports.router.get('/hotspots/:id', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getHotspot));
// ---------- tours ----------
exports.router.get('/tours', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.listTours));
exports.router.get('/tours/:id', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(ex.getTour));
exports.router.get('/tours/:id/next-step', (0, errorHandler_1.asyncHandler)(ex.getTourStep));
// ---------- chat (AI) ----------
exports.router.post('/chat/message', rateLimit_1.chatLimiter, (0, errorHandler_1.asyncHandler)(chat.postMessage));
exports.router.get('/chat/history/:session_id', (0, errorHandler_1.asyncHandler)(chat.getHistory));
exports.router.delete('/chat/history/:session_id', (0, errorHandler_1.asyncHandler)(chat.deleteHistory));
exports.router.get('/chat/suggestions', (0, errorHandler_1.asyncHandler)(chat.getSuggestions));
// หน้าเว็บใช้ซ่อนปุ่มแชทเมื่อผู้ดูแลปิดผู้ช่วย AI
exports.router.get('/chat/config', (0, errorHandler_1.asyncHandler)(async (_req, res) => (0, response_1.ok)(res, { enabled: (await (0, settingsService_1.getAiSettings)()).enabled })));
// ---------- translations ----------
exports.router.get('/translations/:language', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(misc.getTranslations));
exports.router.get('/translations/entity/:type/:id/:language', (0, cacheMiddleware_1.cacheGet)(), (0, errorHandler_1.asyncHandler)(misc.getOneTranslation));
// ---------- analytics ----------
exports.router.post('/analytics/track', (0, errorHandler_1.asyncHandler)(misc.trackEvents));
// สถิติเชิงลึกเปิดเฉพาะผู้ดูแลที่ล็อกอินแล้ว (เดิมเปิดสาธารณะ)
exports.router.get('/analytics/summary', requireAdmin_1.requireAdmin, (0, errorHandler_1.asyncHandler)(misc.getSummary));
// ---------- api index ----------
exports.router.get('/', (_req, res) => (0, response_1.ok)(res, {
    name: 'J-BICS Virtual Exhibition API',
    version: '0.1.0',
    docs: '/api/docs',
}));
//# sourceMappingURL=index.js.map