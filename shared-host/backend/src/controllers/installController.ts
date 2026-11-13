import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../config/db';
import { ok, BadRequest, AppError } from '../utils/response';
import * as installService from '../services/installService';
import { envFileExists } from '../utils/envFile';
import { invalidateInstallCache } from '../middleware/installGuard';
import { syncContent } from '../services/contentSync';

const dbCredsSchema = z.object({
  host: z.string().min(1),
  port: z.coerce.number().int().min(1).max(65535).default(3306),
  user: z.string().min(1),
  password: z.string().default(''),
  database: z.string().min(1),
});

const tokenOf = (req: Request) => req.header('x-reinstall-token') || undefined;

/** ติดตั้งใหม่ได้เมื่อ: ยืนยันตัวตน admin เดิมผ่านหน้าเว็บแล้ว (token) หรือมีไฟล์ reinstall.flag */
const reinstallAuthorized = (req: Request) =>
  installService.isValidReinstallToken(tokenOf(req)) || installService.reinstallAllowed();

/** กันตัวติดตั้งถูกเรียกซ้ำหลังติดตั้งเสร็จแล้ว (เหมือน WordPress เช็ค wp-config.php) */
async function assertCanInstall(req: Request) {
  const status = await installService.checkInstallStatus(db);
  if (status.installed && !reinstallAuthorized(req)) {
    throw new AppError(
      403,
      'ALREADY_INSTALLED',
      'ระบบติดตั้งเสร็จสมบูรณ์แล้ว — ถ้าต้องการติดตั้งใหม่ ให้กด "ติดตั้งใหม่ทั้งหมด" และยืนยันด้วยบัญชี Superadmin เดิม'
    );
  }
  return status;
}

export const getStatus = async (_req: Request, res: Response) => {
  const status = await installService.checkInstallStatus(db);
  return ok(res, { ...status, envFileExists: envFileExists(), reinstallAllowed: installService.reinstallAllowed() });
};

const reinstallAuthSchema = z.object({ email: z.string().min(1), password: z.string().min(1) });

/** ยืนยันตัวตน Superadmin เดิม เพื่อปลดล็อกตัวติดตั้ง (ได้ token อายุ 15 นาที) */
export const reinstallAuth = async (req: Request, res: Response) => {
  const parsed = reinstallAuthSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('กรุณากรอกอีเมลและรหัสผ่าน');

  const valid = await installService.verifyAdmin(db, parsed.data.email, parsed.data.password).catch(() => false);
  if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่าน Superadmin ไม่ถูกต้อง');

  return ok(res, { token: installService.issueReinstallToken(), expiresInMinutes: 15 });
};

export const testDb = async (req: Request, res: Response) => {
  await assertCanInstall(req);
  const parsed = dbCredsSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลฐานข้อมูลไม่ถูกต้อง', parsed.error.flatten());

  const result = await installService.testConnection(parsed.data);
  if (!result.ok) throw BadRequest(result.message);
  return ok(res, { connected: true });
};

export const runMigrations = async (req: Request, res: Response) => {
  await assertCanInstall(req);
  const parsed = dbCredsSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลฐานข้อมูลไม่ถูกต้อง', parsed.error.flatten());

  const check = await installService.testConnection(parsed.data);
  if (!check.ok) throw BadRequest(check.message);

  const result = await installService.runMigrations(parsed.data);
  return ok(res, result);
};

const finishSchema = z.object({
  db: dbCredsSchema,
  superadmin: z.object({
    email: z.string().email(),
    password: z.string().min(1),
    displayName: z.string().optional(),
  }),
  corsOrigins: z.string().optional(),
  byteplus: z
    .object({
      apiUrl: z.string().url().optional().or(z.literal('')),
      apiKey: z.string().optional(),
      model: z.string().optional(),
    })
    .optional(),
  /** ล้างตารางของระบบทั้งหมดก่อนติดตั้ง (เริ่มใหม่ตั้งแต่ศูนย์) */
  wipeData: z.boolean().optional().default(false),
  /** ใส่ข้อมูลตัวอย่างหลังสร้างตาราง */
  seedSample: z.boolean().optional().default(false),
});

export const finishInstall = async (req: Request, res: Response) => {
  await assertCanInstall(req);
  const parsed = finishSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลไม่ถูกต้อง', parsed.error.flatten());
  const { db: dbCreds, superadmin, corsOrigins, byteplus, wipeData, seedSample } = parsed.data;

  const passwordError = installService.validatePassword(superadmin.password);
  if (passwordError) throw BadRequest(passwordError);

  const check = await installService.testConnection(dbCreds);
  if (!check.ok) throw BadRequest(check.message);


  if (wipeData) await installService.wipeDatabase(dbCreds);
  await installService.runMigrations(dbCreds);
  if (seedSample) await installService.runSeeds(dbCreds);
  // แทนที่บัญชี admin เดิมได้เสมอ: ถึงขั้นนี้ผู้ใช้พิสูจน์แล้วว่ารู้รหัสฐานข้อมูล (ซึ่งคุมระบบได้ทั้งหมดอยู่แล้ว)
  // กรณีติดตั้งรอบก่อนสร้าง admin ไว้แต่แอปต่อฐานข้อมูลไม่ได้ จะได้รันตัวติดตั้งซ้ำได้โดยไม่ติด
  await installService.createSuperadmin(dbCreds, superadmin, { replaceExisting: true });
  installService.persistInstallConfig({ db: dbCreds, corsOrigins, byteplus });

  // สิทธิ์ติดตั้งใหม่ใช้ได้ครั้งเดียว
  installService.consumeReinstallFlag();
  installService.consumeReinstallToken(tokenOf(req));
  invalidateInstallCache();

  return ok(res, {
    completed: true,
    message:
      'ติดตั้งเสร็จสมบูรณ์ — กรุณากด Restart App ในหน้า Plesk → Node.js เพื่อให้ค่าที่ตั้งใหม่มีผล',
  });
};

const syncSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
  force: z.boolean().optional(),
});

/**
 * อัปเดตข้อมูลทันทีโดยไม่ต้องติดตั้งใหม่ (ปกติระบบทำให้เองตอน Restart App)
 * force = แทนที่เนื้อหานิทรรศการด้วยชุดในไฟล์อีกครั้งแม้เวอร์ชันจะตรงกันแล้ว
 */
export const syncContentNow = async (req: Request, res: Response) => {
  const parsed = syncSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('กรุณากรอกอีเมลและรหัสผ่าน');

  const valid = await installService.verifyAdmin(db, parsed.data.email, parsed.data.password).catch(() => false);
  if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่าน Superadmin ไม่ถูกต้อง');

  const report = await syncContent(db, { force: parsed.data.force });
  return ok(res, report);
};
