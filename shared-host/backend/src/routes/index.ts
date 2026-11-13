import { Router } from 'express';
import * as ex from '../controllers/exhibitionController';
import * as chat from '../controllers/chatController';
import * as misc from '../controllers/miscController';
import { asyncHandler } from '../middleware/errorHandler';
import { cacheGet } from '../middleware/cacheMiddleware';
import { chatLimiter, publicLimiter } from '../middleware/rateLimit';
import { checkDbConnection } from '../config/db';
import { cache } from '../config/redis';
import { ok } from '../utils/response';
import { adminRouter } from './admin';
import * as visitCtl from '../controllers/visitController';
import rateLimit from 'express-rate-limit';
import { aiReady, getAiSettings } from '../services/settingsService';
import { syncState } from '../services/contentSync';
import { getHomeHistory } from '../services/homeContentService';

export const router = Router();

// ---------- health ----------
router.get('/health', async (_req, res) => {
  const dbUp = await checkDbConnection();
  return res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
    redis: cache.isAvailable ? 'up' : 'down',
    ai: aiReady(await getAiSettings()) ? 'configured' : 'not_configured',
    uptime_seconds: Math.round(process.uptime()),
    // ถ้าอัปเดตฐานข้อมูลตอนเริ่มระบบล้มเหลว จะเห็นสาเหตุที่นี่
    sync_error: syncState.error,
  });
});

// ---------- admin portal (rate limit ของตัวเอง) ----------
router.use('/admin', adminRouter);

// นับผู้เข้าชม: จำกัดต่อ IP กันการยิงเพิ่มยอดรัว ๆ (ยังนับผู้ชมจริงหลายคนหลัง NAT เดียวกันได้ เพราะแยกตาม visitor_id)
const visitLimiter = rateLimit({
  windowMs: 60_000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
});
router.post('/visits/hit', visitLimiter, asyncHandler(visitCtl.hit));

router.use(publicLimiter);
router.get('/visits/summary', asyncHandler(visitCtl.publicSummary));

// ---------- exhibitions & rooms ----------
// เนื้อหาประวัติบนหน้าแรก (ไม่ผ่าน cache เพราะ Admin แก้ไขแล้วต้องเห็นทันที)
router.get('/home/history', asyncHandler(async (_req, res) => ok(res, (await getHomeHistory()).content)));
router.get('/exhibitions', cacheGet(), asyncHandler(ex.listExhibitions));
router.get('/exhibitions/:id', cacheGet(), asyncHandler(ex.getExhibition));
router.get('/exhibitions/:id/hotspots', cacheGet(), asyncHandler(ex.getExhibitionHotspots));
router.get('/exhibitions/:id/exhibits', cacheGet(), asyncHandler(ex.getExhibitionExhibits));
router.get('/rooms/:id', cacheGet(), asyncHandler(ex.getRoom));
router.get('/rooms/:id/exhibits', cacheGet(), asyncHandler(ex.getRoomExhibits));

// ---------- exhibits & hotspots ----------
router.get('/exhibits/search', asyncHandler(ex.search));
router.get('/exhibits/:id', cacheGet(), asyncHandler(ex.getExhibit));
router.get('/exhibits/:id/hotspots', cacheGet(), asyncHandler(ex.getExhibitHotspots));
router.get('/hotspots/:id', cacheGet(), asyncHandler(ex.getHotspot));

// ---------- tours ----------
router.get('/tours', cacheGet(), asyncHandler(ex.listTours));
router.get('/tours/:id', cacheGet(), asyncHandler(ex.getTour));
router.get('/tours/:id/next-step', asyncHandler(ex.getTourStep));

// ---------- chat (AI) ----------
router.post('/chat/message', chatLimiter, asyncHandler(chat.postMessage));
router.get('/chat/history/:session_id', asyncHandler(chat.getHistory));
router.delete('/chat/history/:session_id', asyncHandler(chat.deleteHistory));
router.get('/chat/suggestions', asyncHandler(chat.getSuggestions));
// หน้าเว็บใช้ซ่อนปุ่มแชทเมื่อผู้ดูแลปิดผู้ช่วย AI
router.get('/chat/config', asyncHandler(async (_req, res) => ok(res, { enabled: (await getAiSettings()).enabled })));

// ---------- translations ----------
router.get('/translations/:language', cacheGet(), asyncHandler(misc.getTranslations));
router.get('/translations/entity/:type/:id/:language', cacheGet(), asyncHandler(misc.getOneTranslation));

// ---------- analytics ----------
router.post('/analytics/track', asyncHandler(misc.trackEvents));
router.get('/analytics/summary', asyncHandler(misc.getSummary));

// ---------- api index ----------
router.get('/', (_req, res) =>
  ok(res, {
    name: 'J-BICS Virtual Exhibition API',
    version: '0.1.0',
    docs: '/api/docs',
  })
);
