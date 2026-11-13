import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import knexFactory, { type Knex } from 'knex';
import bcrypt from 'bcryptjs';
import { newId } from '../utils/id';
import { writeEnvFile } from '../utils/envFile';
import { logger } from '../config/logger';

export interface DbCredentials {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export interface SuperadminInput {
  email: string;
  password: string;
  displayName?: string;
}

export type InstallStatus =
  | { installed: false; reason: 'db_unreachable'; message: string }
  | { installed: false; reason: 'schema_missing'; message: string }
  | { installed: false; reason: 'no_admin'; message: string }
  | { installed: true };

/**
 * ติดตั้งใหม่: ต้องมีไฟล์ reinstall.flag ใน root ของแอป (สร้างผ่าน FTP/File Manager)
 * มีแต่คนที่เข้าถึงไฟล์บนเซิร์ฟเวอร์ได้เท่านั้นที่ทำได้ — ไม่มีใครเปิดทางเว็บได้เอง
 * ไฟล์จะถูกลบอัตโนมัติหลังติดตั้งสำเร็จ (ใช้ได้ครั้งเดียว)
 */
const REINSTALL_FLAG = path.join(process.cwd(), 'reinstall.flag');
export const reinstallAllowed = (): boolean => fs.existsSync(REINSTALL_FLAG);
export function consumeReinstallFlag(): void {
  try {
    fs.unlinkSync(REINSTALL_FLAG);
  } catch {
    /* ไม่มีไฟล์ก็ไม่เป็นไร */
  }
}

/**
 * ติดตั้งใหม่ผ่านหน้าเว็บ: ยืนยันตัวตนด้วยอีเมล/รหัสผ่าน Superadmin เดิม แล้วได้ token อายุสั้น
 * เก็บในหน่วยความจำ (หายเมื่อแอป restart ซึ่งก็ถูกต้อง — ต้องยืนยันใหม่)
 */
const TOKEN_TTL_MS = 15 * 60 * 1000;
const reinstallTokens = new Map<string, number>();

export function issueReinstallToken(): string {
  const token = crypto.randomBytes(24).toString('hex');
  reinstallTokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

export function isValidReinstallToken(token: string | undefined): boolean {
  if (!token) return false;
  const exp = reinstallTokens.get(token);
  if (!exp) return false;
  if (exp < Date.now()) {
    reinstallTokens.delete(token);
    return false;
  }
  return true;
}

export function consumeReinstallToken(token: string | undefined): void {
  if (token) reinstallTokens.delete(token);
}

let dummyHash: string | undefined;

/** ตรวจอีเมล/รหัสผ่านกับบัญชี admin ในฐานข้อมูลที่ระบบใช้อยู่ตอนนี้ */
export async function verifyAdmin(db: Knex, email: string, password: string): Promise<boolean> {
  const user = await db('users')
    .where({ email: email.trim().toLowerCase(), role: 'admin', is_active: true })
    .first();
  if (!user) {
    // เทียบกับ hash หลอกด้วยเพื่อให้ใช้เวลาเท่ากัน กันการเดาว่าอีเมลไหนมีอยู่จริง (timing attack)
    dummyHash ??= await bcrypt.hash('dummy-password-for-timing', 12);
    await bcrypt.compare(password, dummyHash);
    return false;
  }
  return bcrypt.compare(password, user.password_hash);
}

/**
 * ตารางของระบบนี้เท่านั้น (ลบตามลำดับ dependency) — ไม่ใช้ DROP ทุกตารางในฐานข้อมูล
 * เผื่อกรณีฐานข้อมูลบน shared host ถูกใช้ร่วมกับเว็บอื่น
 */
const APP_TABLES = [
  'analytics',
  'chat_messages',
  'knowledge_chunks',
  'knowledge_sources',
  'knowledge_entries',
  'users',
  'tour_routes',
  'translations',
  'hotspots',
  'exhibits',
  'rooms',
  'exhibitions',
  'content_versions',
  'app_settings',
  'visit_adjustments',
  'visit_page_daily',
  'visit_daily',
  'visit_seen',
  'knex_migrations',
  'knex_migrations_lock',
];

/** ล้างข้อมูลทั้งหมดของระบบ (drop ตารางของระบบ) เพื่อติดตั้งใหม่ตั้งแต่ศูนย์ */
export async function wipeDatabase(creds: DbCredentials): Promise<void> {
  const db = tempConnection(creds);
  try {
    await db.raw('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of APP_TABLES) {
      await db.schema.dropTableIfExists(table);
    }
    await db.raw('SET FOREIGN_KEY_CHECKS = 1');
    logger.warn('Installer: wiped all application tables for a fresh install');
  } finally {
    await db.destroy().catch(() => undefined);
  }
}

const SEEDS_DIR = path.join(__dirname, '..', '..', 'seeds');

/** ใส่ข้อมูลตัวอย่าง (3 ห้อง 4 ชิ้นงาน 1 ทัวร์) */
export async function runSeeds(creds: DbCredentials): Promise<void> {
  const db = tempConnection(creds);
  try {
    await db.seed.run({ directory: SEEDS_DIR, loadExtensions: ['.js'] });
  } finally {
    await db.destroy().catch(() => undefined);
  }
}

export const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'migrations');

/** สร้าง knex instance ชั่วคราวจาก credentials ที่ผู้ใช้กรอกในตัวติดตั้ง (ไม่ใช่ instance หลักของแอป) */
function tempConnection(creds: DbCredentials): Knex {
  return knexFactory({
    client: 'mysql2',
    connection: {
      host: creds.host,
      port: creds.port,
      user: creds.user,
      password: creds.password,
      database: creds.database,
      charset: 'utf8mb4',
    },
    pool: { min: 0, max: 2 },
  });
}

/** ทดสอบว่าเชื่อมต่อฐานข้อมูลด้วย credentials นี้ได้จริงไหม */
export async function testConnection(creds: DbCredentials): Promise<{ ok: true } | { ok: false; message: string }> {
  const db = tempConnection(creds);
  try {
    await db.raw('select 1');
    return { ok: true };
  } catch (err) {
    return { ok: false, message: describeDbError(err) };
  } finally {
    await db.destroy().catch(() => undefined);
  }
}

function describeDbError(err: unknown): string {
  const code = (err as { code?: string })?.code;
  const msg = (err as Error)?.message ?? String(err);
  if (code === 'ECONNREFUSED') return 'เชื่อมต่อฐานข้อมูลไม่ได้ — ตรวจสอบ Host/Port อีกครั้ง';
  if (code === 'ER_ACCESS_DENIED_ERROR') return 'ชื่อผู้ใช้หรือรหัสผ่านฐานข้อมูลไม่ถูกต้อง';
  if (code === 'ER_BAD_DB_ERROR') return 'ไม่พบฐานข้อมูลชื่อนี้ — ต้องสร้าง database ไว้ล่วงหน้าใน Plesk (Databases) ก่อน';
  return msg;
}

/**
 * ตรวจสถานะการติดตั้งโดยเช็คจากฐานข้อมูลจริง (ไม่ใช่แค่ไฟล์ .env)
 * เหมือน WordPress ที่เช็คจาก wp_options — ทนต่อกรณี .env มีอยู่แต่ตั้งค่าไม่สมบูรณ์
 */
export async function checkInstallStatus(db: Knex): Promise<InstallStatus> {
  try {
    await db.raw('select 1');
  } catch (err) {
    // บอกสาเหตุ (รหัส error ของฐานข้อมูล) ช่วยวินิจฉัยได้ โดยไม่เปิดเผยค่า credentials
    return { installed: false, reason: 'db_unreachable', message: describeDbError(err) };
  }

  try {
    const [{ count }] = await db('users').where('role', 'admin').count<{ count: string }[]>('* as count');
    if (Number(count) > 0) return { installed: true };
    return { installed: false, reason: 'no_admin', message: 'ยังไม่มีบัญชี Superadmin' };
  } catch {
    return { installed: false, reason: 'schema_missing', message: 'ยังไม่ได้สร้างตาราง — ต้องรัน migration ก่อน' };
  }
}

/** รัน migration ทั้งหมดด้วย credentials ที่กรอกในตัวติดตั้ง */
export async function runMigrations(creds: DbCredentials): Promise<{ batchNo: number; migrations: string[] }> {
  const db = tempConnection(creds);
  try {
    const [batchNo, migrations] = await db.migrate.latest({ directory: MIGRATIONS_DIR, extension: 'js' });
    logger.info(`Installer: ran migrations batch ${batchNo} (${migrations.length} files)`);
    return { batchNo, migrations };
  } finally {
    await db.destroy().catch(() => undefined);
  }
}

const PASSWORD_MIN_LENGTH = 8;

export function validatePassword(pw: string): string | null {
  if (pw.length < PASSWORD_MIN_LENGTH) return `รหัสผ่านต้องมีอย่างน้อย ${PASSWORD_MIN_LENGTH} ตัวอักษร`;
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
  return null;
}

/** สร้างบัญชี Superadmin คนแรก — ล้มถ้ามี admin อยู่แล้ว (กันสร้างซ้ำผ่านตัวติดตั้ง) */
export async function createSuperadmin(
  creds: DbCredentials,
  input: SuperadminInput,
  opts: { replaceExisting?: boolean } = {}
): Promise<void> {
  const db = tempConnection(creds);
  try {
    const [{ count }] = await db('users').where('role', 'admin').count<{ count: string }[]>('* as count');
    if (Number(count) > 0 && !opts.replaceExisting) {
      throw new Error('มีบัญชี Superadmin อยู่แล้ว — ตัวติดตั้งถูกล็อกไว้ ไม่สามารถสร้างซ้ำได้');
    }
    if (opts.replaceExisting) {
      // ติดตั้งใหม่: แทนที่บัญชี admin เดิม (ข้อมูลนิทรรศการ/แชทอื่น ๆ ไม่ถูกแตะ)
      await db('users').where('role', 'admin').orWhere('email', input.email.trim().toLowerCase()).del();
    }

    const passwordError = validatePassword(input.password);
    if (passwordError) throw new Error(passwordError);

    const passwordHash = await bcrypt.hash(input.password, 12);
    await db('users').insert({
      id: newId(),
      email: input.email.trim().toLowerCase(),
      password_hash: passwordHash,
      display_name: input.displayName?.trim() || 'Administrator',
      role: 'admin',
      is_active: true,
    });
  } finally {
    await db.destroy().catch(() => undefined);
  }
}

export interface FinishInstallInput {
  db: DbCredentials;
  corsOrigins?: string;
  byteplus?: { apiUrl?: string; apiKey?: string; model?: string };
}

/** เขียนค่าติดตั้งทั้งหมดลง .env — ต้อง restart แอป (Passenger) เพื่อให้โหลดค่าใหม่มีผล */
export function persistInstallConfig(input: FinishInstallInput): void {
  const patch: Record<string, string> = {
    NODE_ENV: 'production',
    DB_HOST: input.db.host,
    DB_PORT: String(input.db.port),
    DB_USER: input.db.user,
    DB_PASSWORD: input.db.password,
    DB_NAME: input.db.database,
  };
  if (input.corsOrigins) patch.CORS_ORIGINS = input.corsOrigins;
  if (input.byteplus?.apiUrl) patch.BYTEPLUS_API_URL = input.byteplus.apiUrl;
  if (input.byteplus?.apiKey) patch.BYTEPLUS_API_KEY = input.byteplus.apiKey;
  if (input.byteplus?.model) patch.BYTEPLUS_MODEL = input.byteplus.model;

  writeEnvFile(patch);
}
