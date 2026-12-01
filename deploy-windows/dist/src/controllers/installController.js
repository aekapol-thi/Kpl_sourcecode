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
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncContentNow = exports.finishInstall = exports.runMigrations = exports.testDb = exports.reinstallAuth = exports.getStatus = void 0;
const zod_1 = require("zod");
const db_1 = require("../config/db");
const response_1 = require("../utils/response");
const installService = __importStar(require("../services/installService"));
const envFile_1 = require("../utils/envFile");
const installGuard_1 = require("../middleware/installGuard");
const contentSync_1 = require("../services/contentSync");
const dbCredsSchema = zod_1.z.object({
    host: zod_1.z.string().min(1),
    port: zod_1.z.coerce.number().int().min(1).max(65535).default(3306),
    user: zod_1.z.string().min(1),
    password: zod_1.z.string().default(''),
    database: zod_1.z.string().min(1),
});
const tokenOf = (req) => req.header('x-reinstall-token') || undefined;
/** ติดตั้งใหม่ได้เมื่อ: ยืนยันตัวตน admin เดิมผ่านหน้าเว็บแล้ว (token) หรือมีไฟล์ reinstall.flag */
const reinstallAuthorized = (req) => installService.isValidReinstallToken(tokenOf(req)) || installService.reinstallAllowed();
/** กันตัวติดตั้งถูกเรียกซ้ำหลังติดตั้งเสร็จแล้ว (เหมือน WordPress เช็ค wp-config.php) */
async function assertCanInstall(req) {
    const status = await installService.checkInstallStatus(db_1.db);
    if (status.installed && !reinstallAuthorized(req)) {
        throw new response_1.AppError(403, 'ALREADY_INSTALLED', 'ระบบติดตั้งเสร็จสมบูรณ์แล้ว — ถ้าต้องการติดตั้งใหม่ ให้กด "ติดตั้งใหม่ทั้งหมด" และยืนยันด้วยบัญชี Superadmin เดิม');
    }
    return status;
}
const getStatus = async (_req, res) => {
    const status = await installService.checkInstallStatus(db_1.db);
    return (0, response_1.ok)(res, { ...status, envFileExists: (0, envFile_1.envFileExists)(), reinstallAllowed: installService.reinstallAllowed() });
};
exports.getStatus = getStatus;
const reinstallAuthSchema = zod_1.z.object({ email: zod_1.z.string().min(1), password: zod_1.z.string().min(1) });
/** ยืนยันตัวตน Superadmin เดิม เพื่อปลดล็อกตัวติดตั้ง (ได้ token อายุ 15 นาที) */
const reinstallAuth = async (req, res) => {
    const parsed = reinstallAuthSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('กรุณากรอกอีเมลและรหัสผ่าน');
    const valid = await installService.verifyAdmin(db_1.db, parsed.data.email, parsed.data.password).catch(() => false);
    if (!valid)
        throw new response_1.AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่าน Superadmin ไม่ถูกต้อง');
    return (0, response_1.ok)(res, { token: installService.issueReinstallToken(), expiresInMinutes: 15 });
};
exports.reinstallAuth = reinstallAuth;
const testDb = async (req, res) => {
    await assertCanInstall(req);
    const parsed = dbCredsSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลฐานข้อมูลไม่ถูกต้อง', parsed.error.flatten());
    const result = await installService.testConnection(parsed.data);
    if (!result.ok)
        throw (0, response_1.BadRequest)(result.message);
    return (0, response_1.ok)(res, { connected: true });
};
exports.testDb = testDb;
const runMigrations = async (req, res) => {
    await assertCanInstall(req);
    const parsed = dbCredsSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลฐานข้อมูลไม่ถูกต้อง', parsed.error.flatten());
    const check = await installService.testConnection(parsed.data);
    if (!check.ok)
        throw (0, response_1.BadRequest)(check.message);
    const result = await installService.runMigrations(parsed.data);
    return (0, response_1.ok)(res, result);
};
exports.runMigrations = runMigrations;
const finishSchema = zod_1.z.object({
    db: dbCredsSchema,
    superadmin: zod_1.z.object({
        email: zod_1.z.string().email(),
        password: zod_1.z.string().min(1),
        displayName: zod_1.z.string().optional(),
    }),
    corsOrigins: zod_1.z.string().optional(),
    byteplus: zod_1.z
        .object({
        apiUrl: zod_1.z.string().url().optional().or(zod_1.z.literal('')),
        apiKey: zod_1.z.string().optional(),
        model: zod_1.z.string().optional(),
    })
        .optional(),
    /** ล้างตารางของระบบทั้งหมดก่อนติดตั้ง (เริ่มใหม่ตั้งแต่ศูนย์) */
    wipeData: zod_1.z.boolean().optional().default(false),
    /** ใส่ข้อมูลตัวอย่างหลังสร้างตาราง */
    seedSample: zod_1.z.boolean().optional().default(false),
});
const finishInstall = async (req, res) => {
    await assertCanInstall(req);
    const parsed = finishSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง', parsed.error.flatten());
    const { db: dbCreds, superadmin, corsOrigins, byteplus, wipeData, seedSample } = parsed.data;
    const passwordError = installService.validatePassword(superadmin.password);
    if (passwordError)
        throw (0, response_1.BadRequest)(passwordError);
    const check = await installService.testConnection(dbCreds);
    if (!check.ok)
        throw (0, response_1.BadRequest)(check.message);
    if (wipeData)
        await installService.wipeDatabase(dbCreds);
    await installService.runMigrations(dbCreds);
    if (seedSample)
        await installService.runSeeds(dbCreds);
    // แทนที่บัญชี admin เดิมได้เสมอ: ถึงขั้นนี้ผู้ใช้พิสูจน์แล้วว่ารู้รหัสฐานข้อมูล (ซึ่งคุมระบบได้ทั้งหมดอยู่แล้ว)
    // กรณีติดตั้งรอบก่อนสร้าง admin ไว้แต่แอปต่อฐานข้อมูลไม่ได้ จะได้รันตัวติดตั้งซ้ำได้โดยไม่ติด
    await installService.createSuperadmin(dbCreds, superadmin, { replaceExisting: true });
    installService.persistInstallConfig({ db: dbCreds, corsOrigins, byteplus });
    // สิทธิ์ติดตั้งใหม่ใช้ได้ครั้งเดียว
    installService.consumeReinstallFlag();
    installService.consumeReinstallToken(tokenOf(req));
    (0, installGuard_1.invalidateInstallCache)();
    // เริ่มแอปใหม่อัตโนมัติให้ค่าใน .env มีผลโดยไม่ต้องกดเอง:
    //  - Windows Service (NSSM, AUTO_RESTART_AFTER_INSTALL=true) เริ่มใหม่เองเมื่อโปรเซสจบ
    //  - Plesk / cPanel (Phusion Passenger เช่น Host ATOM) แตะ tmp/restart.txt แล้วจบโปรเซส — Passenger เปิดใหม่ในคำขอถัดไป
    const passenger = isPassenger();
    const autoRestart = process.env.AUTO_RESTART_AFTER_INSTALL === 'true' || passenger;
    if (passenger)
        touchPassengerRestart();
    if (autoRestart)
        setTimeout(() => process.exit(0), 2000).unref();
    return (0, response_1.ok)(res, {
        completed: true,
        message: autoRestart
            ? 'ติดตั้งเสร็จสมบูรณ์ — ระบบกำลังเริ่มใหม่อัตโนมัติ กรุณารอประมาณ 10 วินาทีแล้วเข้าสู่ระบบ'
            : 'ติดตั้งเสร็จสมบูรณ์ — กรุณารีสตาร์ตแอป (Windows Service หรือปุ่ม Restart App ใน Plesk) เพื่อให้ค่าที่ตั้งใหม่มีผล',
    });
};
exports.finishInstall = finishInstall;
/** รันอยู่ใต้ Phusion Passenger (Plesk / cPanel "Setup Node.js App") หรือไม่ */
function isPassenger() {
    return Boolean(process.env.PASSENGER_APP_ENV || process.env.PASSENGER_BASE_URI || typeof globalThis.PhusionPassenger !== 'undefined');
}
/** แตะไฟล์ tmp/restart.txt — วิธีมาตรฐานสั่ง Passenger ให้เริ่มแอปใหม่ */
function touchPassengerRestart() {
    try {
        const fs = require('node:fs');
        const path = require('node:path');
        const dir = path.join(process.cwd(), 'tmp');
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, 'restart.txt');
        const now = new Date();
        fs.writeFileSync(file, now.toISOString());
        fs.utimesSync(file, now, now);
    }
    catch {
        /* เขียนไม่ได้ก็ไม่เป็นไร — การจบโปรเซสด้านล่างทำให้ Passenger เปิดแอปใหม่อยู่แล้ว */
    }
}
const syncSchema = zod_1.z.object({
    email: zod_1.z.string().min(1),
    password: zod_1.z.string().min(1),
    force: zod_1.z.boolean().optional(),
});
/**
 * อัปเดตข้อมูลทันทีโดยไม่ต้องติดตั้งใหม่ (ปกติระบบทำให้เองตอน Restart App)
 * force = แทนที่เนื้อหานิทรรศการด้วยชุดในไฟล์อีกครั้งแม้เวอร์ชันจะตรงกันแล้ว
 */
const syncContentNow = async (req, res) => {
    const parsed = syncSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('กรุณากรอกอีเมลและรหัสผ่าน');
    const valid = await installService.verifyAdmin(db_1.db, parsed.data.email, parsed.data.password).catch(() => false);
    if (!valid)
        throw new response_1.AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่าน Superadmin ไม่ถูกต้อง');
    const report = await (0, contentSync_1.syncContent)(db_1.db, { force: parsed.data.force });
    return (0, response_1.ok)(res, report);
};
exports.syncContentNow = syncContentNow;
//# sourceMappingURL=installController.js.map