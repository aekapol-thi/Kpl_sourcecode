import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as installController from '../controllers/installController';
import { asyncHandler } from '../middleware/errorHandler';

export const installRouter = Router();

// ตัวติดตั้งยิงได้บ่อยกว่า endpoint ทั่วไปเล็กน้อยตอนทดสอบเชื่อมต่อ DB แต่ยังต้องจำกัดไว้กันโจมตี
const installLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

installRouter.use(installLimiter);

installRouter.get('/status', asyncHandler(installController.getStatus));
installRouter.post('/reinstall-auth', asyncHandler(installController.reinstallAuth));
installRouter.post('/test-db', asyncHandler(installController.testDb));
installRouter.post('/migrate', asyncHandler(installController.runMigrations));
installRouter.post('/finish', asyncHandler(installController.finishInstall));
installRouter.post('/sync-content', asyncHandler(installController.syncContentNow));
