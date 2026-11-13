"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIGRATIONS_DIR = exports.reinstallAllowed = void 0;
exports.consumeReinstallFlag = consumeReinstallFlag;
exports.issueReinstallToken = issueReinstallToken;
exports.isValidReinstallToken = isValidReinstallToken;
exports.consumeReinstallToken = consumeReinstallToken;
exports.verifyAdmin = verifyAdmin;
exports.wipeDatabase = wipeDatabase;
exports.runSeeds = runSeeds;
exports.testConnection = testConnection;
exports.checkInstallStatus = checkInstallStatus;
exports.runMigrations = runMigrations;
exports.validatePassword = validatePassword;
exports.createSuperadmin = createSuperadmin;
exports.persistInstallConfig = persistInstallConfig;
const node_crypto_1 = __importDefault(require("node:crypto"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const knex_1 = __importDefault(require("knex"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const id_1 = require("../utils/id");
const envFile_1 = require("../utils/envFile");
const logger_1 = require("../config/logger");
/**
 * ติดตั้งใหม่: ต้องมีไฟล์ reinstall.flag ใน root ของแอป (สร้างผ่าน FTP/File Manager)
 * มีแต่คนที่เข้าถึงไฟล์บนเซิร์ฟเวอร์ได้เท่านั้นที่ทำได้ — ไม่มีใครเปิดทางเว็บได้เอง
 * ไฟล์จะถูกลบอัตโนมัติหลังติดตั้งสำเร็จ (ใช้ได้ครั้งเดียว)
 */
const REINSTALL_FLAG = node_path_1.default.join(process.cwd(), 'reinstall.flag');
const reinstallAllowed = () => node_fs_1.default.existsSync(REINSTALL_FLAG);
exports.reinstallAllowed = reinstallAllowed;
function consumeReinstallFlag() {
    try {
        node_fs_1.default.unlinkSync(REINSTALL_FLAG);
    }
    catch {
        /* ไม่มีไฟล์ก็ไม่เป็นไร */
    }
}
/**
 * ติดตั้งใหม่ผ่านหน้าเว็บ: ยืนยันตัวตนด้วยอีเมล/รหัสผ่าน Superadmin เดิม แล้วได้ token อายุสั้น
 * เก็บในหน่วยความจำ (หายเมื่อแอป restart ซึ่งก็ถูกต้อง — ต้องยืนยันใหม่)
 */
const TOKEN_TTL_MS = 15 * 60 * 1000;
const reinstallTokens = new Map();
function issueReinstallToken() {
    const token = node_crypto_1.default.randomBytes(24).toString('hex');
    reinstallTokens.set(token, Date.now() + TOKEN_TTL_MS);
    return token;
}
function isValidReinstallToken(token) {
    if (!token)
        return false;
    const exp = reinstallTokens.get(token);
    if (!exp)
        return false;
    if (exp < Date.now()) {
        reinstallTokens.delete(token);
        return false;
    }
    return true;
}
function consumeReinstallToken(token) {
    if (token)
        reinstallTokens.delete(token);
}
let dummyHash;
/** ตรวจอีเมล/รหัสผ่านกับบัญชี admin ในฐานข้อมูลที่ระบบใช้อยู่ตอนนี้ */
async function verifyAdmin(db, email, password) {
    const user = await db('users')
        .where({ email: email.trim().toLowerCase(), role: 'admin', is_active: true })
        .first();
    if (!user) {
        // เทียบกับ hash หลอกด้วยเพื่อให้ใช้เวลาเท่ากัน กันการเดาว่าอีเมลไหนมีอยู่จริง (timing attack)
        dummyHash ??= await bcryptjs_1.default.hash('dummy-password-for-timing', 12);
        await bcryptjs_1.default.compare(password, dummyHash);
        return false;
    }
    return bcryptjs_1.default.compare(password, user.password_hash);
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
async function wipeDatabase(creds) {
    const db = tempConnection(creds);
    try {
        await db.raw('SET FOREIGN_KEY_CHECKS = 0');
        for (const table of APP_TABLES) {
            await db.schema.dropTableIfExists(table);
        }
        await db.raw('SET FOREIGN_KEY_CHECKS = 1');
        logger_1.logger.warn('Installer: wiped all application tables for a fresh install');
    }
    finally {
        await db.destroy().catch(() => undefined);
    }
}
const SEEDS_DIR = node_path_1.default.join(__dirname, '..', '..', 'seeds');
/** ใส่ข้อมูลตัวอย่าง (3 ห้อง 4 ชิ้นงาน 1 ทัวร์) */
async function runSeeds(creds) {
    const db = tempConnection(creds);
    try {
        await db.seed.run({ directory: SEEDS_DIR, loadExtensions: ['.js'] });
    }
    finally {
        await db.destroy().catch(() => undefined);
    }
}
exports.MIGRATIONS_DIR = node_path_1.default.join(__dirname, '..', '..', 'migrations');
/** สร้าง knex instance ชั่วคราวจาก credentials ที่ผู้ใช้กรอกในตัวติดตั้ง (ไม่ใช่ instance หลักของแอป) */
function tempConnection(creds) {
    return (0, knex_1.default)({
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
async function testConnection(creds) {
    const db = tempConnection(creds);
    try {
        await db.raw('select 1');
        return { ok: true };
    }
    catch (err) {
        return { ok: false, message: describeDbError(err) };
    }
    finally {
        await db.destroy().catch(() => undefined);
    }
}
function describeDbError(err) {
    const code = err?.code;
    const msg = err?.message ?? String(err);
    if (code === 'ECONNREFUSED')
        return 'เชื่อมต่อฐานข้อมูลไม่ได้ — ตรวจสอบ Host/Port อีกครั้ง';
    if (code === 'ER_ACCESS_DENIED_ERROR')
        return 'ชื่อผู้ใช้หรือรหัสผ่านฐานข้อมูลไม่ถูกต้อง';
    if (code === 'ER_BAD_DB_ERROR')
        return 'ไม่พบฐานข้อมูลชื่อนี้ — ต้องสร้าง database ไว้ล่วงหน้าใน Plesk (Databases) ก่อน';
    return msg;
}
/**
 * ตรวจสถานะการติดตั้งโดยเช็คจากฐานข้อมูลจริง (ไม่ใช่แค่ไฟล์ .env)
 * เหมือน WordPress ที่เช็คจาก wp_options — ทนต่อกรณี .env มีอยู่แต่ตั้งค่าไม่สมบูรณ์
 */
async function checkInstallStatus(db) {
    try {
        await db.raw('select 1');
    }
    catch (err) {
        // บอกสาเหตุ (รหัส error ของฐานข้อมูล) ช่วยวินิจฉัยได้ โดยไม่เปิดเผยค่า credentials
        return { installed: false, reason: 'db_unreachable', message: describeDbError(err) };
    }
    try {
        const [{ count }] = await db('users').where('role', 'admin').count('* as count');
        if (Number(count) > 0)
            return { installed: true };
        return { installed: false, reason: 'no_admin', message: 'ยังไม่มีบัญชี Superadmin' };
    }
    catch {
        return { installed: false, reason: 'schema_missing', message: 'ยังไม่ได้สร้างตาราง — ต้องรัน migration ก่อน' };
    }
}
/** รัน migration ทั้งหมดด้วย credentials ที่กรอกในตัวติดตั้ง */
async function runMigrations(creds) {
    const db = tempConnection(creds);
    try {
        const [batchNo, migrations] = await db.migrate.latest({ directory: exports.MIGRATIONS_DIR, extension: 'js' });
        logger_1.logger.info(`Installer: ran migrations batch ${batchNo} (${migrations.length} files)`);
        return { batchNo, migrations };
    }
    finally {
        await db.destroy().catch(() => undefined);
    }
}
const PASSWORD_MIN_LENGTH = 8;
function validatePassword(pw) {
    if (pw.length < PASSWORD_MIN_LENGTH)
        return `รหัสผ่านต้องมีอย่างน้อย ${PASSWORD_MIN_LENGTH} ตัวอักษร`;
    if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw))
        return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
    return null;
}
/** สร้างบัญชี Superadmin คนแรก — ล้มถ้ามี admin อยู่แล้ว (กันสร้างซ้ำผ่านตัวติดตั้ง) */
async function createSuperadmin(creds, input, opts = {}) {
    const db = tempConnection(creds);
    try {
        const [{ count }] = await db('users').where('role', 'admin').count('* as count');
        if (Number(count) > 0 && !opts.replaceExisting) {
            throw new Error('มีบัญชี Superadmin อยู่แล้ว — ตัวติดตั้งถูกล็อกไว้ ไม่สามารถสร้างซ้ำได้');
        }
        if (opts.replaceExisting) {
            // ติดตั้งใหม่: แทนที่บัญชี admin เดิม (ข้อมูลนิทรรศการ/แชทอื่น ๆ ไม่ถูกแตะ)
            await db('users').where('role', 'admin').orWhere('email', input.email.trim().toLowerCase()).del();
        }
        const passwordError = validatePassword(input.password);
        if (passwordError)
            throw new Error(passwordError);
        const passwordHash = await bcryptjs_1.default.hash(input.password, 12);
        await db('users').insert({
            id: (0, id_1.newId)(),
            email: input.email.trim().toLowerCase(),
            password_hash: passwordHash,
            display_name: input.displayName?.trim() || 'Administrator',
            role: 'admin',
            is_active: true,
        });
    }
    finally {
        await db.destroy().catch(() => undefined);
    }
}
/** เขียนค่าติดตั้งทั้งหมดลง .env — ต้อง restart แอป (Passenger) เพื่อให้โหลดค่าใหม่มีผล */
function persistInstallConfig(input) {
    const patch = {
        NODE_ENV: 'production',
        DB_HOST: input.db.host,
        DB_PORT: String(input.db.port),
        DB_USER: input.db.user,
        DB_PASSWORD: input.db.password,
        DB_NAME: input.db.database,
    };
    if (input.corsOrigins)
        patch.CORS_ORIGINS = input.corsOrigins;
    if (input.byteplus?.apiUrl)
        patch.BYTEPLUS_API_URL = input.byteplus.apiUrl;
    if (input.byteplus?.apiKey)
        patch.BYTEPLUS_API_KEY = input.byteplus.apiKey;
    if (input.byteplus?.model)
        patch.BYTEPLUS_MODEL = input.byteplus.model;
    // กุญแจลงลายเซ็น token: สร้างครั้งเดียว คงค่าเดิมเมื่อติดตั้งซ้ำ (ไม่ทำให้ผู้ดูแลหลุดออกจากระบบโดยไม่จำเป็น)
    patch.ADMIN_TOKEN_SECRET = (0, envFile_1.readEnvFile)().ADMIN_TOKEN_SECRET || node_crypto_1.default.randomBytes(32).toString('hex');
    (0, envFile_1.writeEnvFile)(patch);
}
//# sourceMappingURL=installService.js.map