import { Router } from 'express';
import * as ex from '../controllers/exhibitionController';
import * as chat from '../controllers/chatController';
import * as misc from '../controllers/miscController';
import { asyncHandler } from '../middleware/errorHandler';
import { cacheGet } from '../middleware/cacheMiddleware';
import { chatLimiter, publicLimiter } from '../middleware/rateLimit';
import { checkDbConnection } from '../config/db';
import { cache } from '../config/redis';
import { config } from '../config';
import { ok } from '../utils/response';
import { listNews } from '../services/newsService';

export const router = Router();

// ---------- health ----------
router.get('/health', async (_req, res) => {
  const dbUp = await checkDbConnection();
  return res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
    redis: cache.isAvailable ? 'up' : 'down',
    ai: config.byteplus.enabled ? 'configured' : 'not_configured',
    uptime_seconds: Math.round(process.uptime()),
  });
});

router.use(publicLimiter);

// ---------- exhibitions & rooms ----------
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

// ---------- news ----------
router.get('/news', cacheGet(300), asyncHandler(async (_req, res) => ok(res, await listNews())));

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
