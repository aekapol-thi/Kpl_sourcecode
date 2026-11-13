import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as admin from '../controllers/adminController';
import { asyncHandler } from '../middleware/errorHandler';
import { requireAdmin } from '../middleware/requireAdmin';

export const adminRouter = Router();

// กันเดารหัสผ่าน: เข้าสู่ระบบได้ไม่เกิน 10 ครั้ง / 15 นาที / IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_ATTEMPTS', message: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาที' } },
});

adminRouter.post('/login', loginLimiter, asyncHandler(admin.login));

adminRouter.use(asyncHandler(requireAdmin));
adminRouter.get('/me', asyncHandler(admin.me));
adminRouter.get('/exhibitions', asyncHandler(admin.listExhibitions));
adminRouter.patch('/exhibitions/:id', asyncHandler(admin.setPublished));
adminRouter.get('/ai-settings', asyncHandler(admin.getAiSettings));
adminRouter.put('/ai-settings', asyncHandler(admin.updateAiSettings));
adminRouter.post('/ai-settings/test', asyncHandler(admin.testAi));
adminRouter.post('/ai-settings/models', asyncHandler(admin.listModels));

// แหล่งความรู้ของ AI
adminRouter.get('/knowledge-sources', asyncHandler(admin.listSources));
adminRouter.post('/knowledge-sources/url', asyncHandler(admin.addSourceUrl));
adminRouter.post(
  '/knowledge-sources/upload',
  express.raw({ type: () => true, limit: '16mb' }),
  asyncHandler(admin.uploadSource)
);
adminRouter.post('/knowledge-sources/scan-folder', asyncHandler(admin.scanSourcesFolder));
adminRouter.post('/knowledge-sources/search', asyncHandler(admin.searchSources));
adminRouter.post('/knowledge-sources/:id/refresh', asyncHandler(admin.refreshSource));
adminRouter.get('/knowledge-sources/:id/preview', asyncHandler(admin.previewSource));
adminRouter.patch('/knowledge-sources/:id', asyncHandler(admin.updateSource));
adminRouter.delete('/knowledge-sources/:id', asyncHandler(admin.deleteSource));
adminRouter.post('/ai-settings/web-test', asyncHandler(admin.testWebSearch));

// นับผู้เข้าชม
adminRouter.get('/visits/summary', asyncHandler(admin.visitsSummary));
adminRouter.post('/visits/adjust', asyncHandler(admin.visitsAdjust));
adminRouter.patch('/visits/daily/:day', asyncHandler(admin.visitsSetDay));
adminRouter.put('/visits/settings', asyncHandler(admin.visitsSettings));
adminRouter.post('/visits/reset', asyncHandler(admin.visitsReset));

// จัดวางภาพ / ชิ้นงานบนผนัง
adminRouter.get('/exhibitions/:id/layout', asyncHandler(admin.getLayout));
adminRouter.post('/exhibits', asyncHandler(admin.createExhibit));
adminRouter.put('/exhibits/:id', asyncHandler(admin.updateExhibit));
adminRouter.delete('/exhibits/:id', asyncHandler(admin.removeExhibit));
adminRouter.post('/uploads/image', express.raw({ type: () => true, limit: '9mb' }), asyncHandler(admin.uploadImage));

// ห้องจัดแสดง / ประตูเชื่อมห้อง
adminRouter.post('/rooms', asyncHandler(admin.createRoom));
adminRouter.put('/rooms/:id', asyncHandler(admin.updateRoom));
adminRouter.delete('/rooms/:id', asyncHandler(admin.removeRoom));

// แปลภาษาไทย → อังกฤษ/จีน ด้วย BytePlus
adminRouter.post('/translate', asyncHandler(admin.aiTranslate));

// เนื้อหาหน้าแรก
adminRouter.get('/home-history', asyncHandler(admin.getHomeHistory));
adminRouter.put('/home-history', asyncHandler(admin.saveHomeHistory));
