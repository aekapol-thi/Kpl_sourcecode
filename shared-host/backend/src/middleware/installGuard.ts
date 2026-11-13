import type { NextFunction, Request, Response } from 'express';
import { db } from '../config/db';
import { checkInstallStatus } from '../services/installService';
import { fail } from '../utils/response';

/**
 * ปิดกั้นทุก route ของแอปจริงจนกว่าจะติดตั้งเสร็จ (เช็คจากฐานข้อมูล ไม่ใช่ไฟล์ .env)
 * เหมือน WordPress ที่บังคับไป wp-admin/install.php จนกว่า wp-config.php จะพร้อมและมีผู้ใช้แล้ว
 *
 * แคชผลไว้สั้น ๆ กันเช็คฐานข้อมูลทุก request (ตัวติดตั้งเองไม่ผ่าน middleware นี้ ดู app.ts)
 */
let cachedInstalled = false;
let cachedAt = 0;
const CACHE_MS = 5000;

export async function installGuard(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  if (!cachedInstalled || now - cachedAt > CACHE_MS) {
    const status = await checkInstallStatus(db).catch(
      () => ({ installed: false, reason: 'db_unreachable', message: '' }) as const
    );
    cachedInstalled = status.installed;
    cachedAt = now;
  }

  if (cachedInstalled) return next();

  if (req.path.startsWith('/api/')) {
    return fail(res, 503, 'NOT_INSTALLED', 'ระบบยังไม่ได้ติดตั้ง — ไปที่ /install เพื่อตั้งค่าเริ่มต้น');
  }
  return res.redirect('/install');
}

/** เรียกครั้งเดียวตอน finish install สำเร็จ เพื่อไม่ต้องรอ cache หมดอายุ */
export function invalidateInstallCache() {
  cachedAt = 0;
}
