"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LOCK_MINUTES = exports.MAX_FAILED_LOGINS = void 0;
exports.login = login;
exports.verifyToken = verifyToken;
exports.issueToken = issueToken;
exports.present = present;
const node_crypto_1 = require("node:crypto");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../config/db");
const config_1 = require("../config");
const response_1 = require("../utils/response");
const roles = require("./userRoles");
/**
 * โทเค็นเข้าสู่ระบบ Admin Portal แบบลงลายเซ็น (ไม่ต้องเก็บ session ในหน่วยความจำ)
 * — ใช้ได้แม้ Plesk/Passenger/IIS รันแอปหลาย process หรือรีสตาร์ต
 * — กุญแจลงลายเซ็นผูกกับ password hash และ session_version ของผู้ใช้:
 *   เปลี่ยนรหัสผ่าน หรือผู้ดูแลสั่ง "ออกจากระบบทุกเครื่อง" (session_version + 1) → โทเค็นเก่าใช้ไม่ได้ทันที
 *
 * ป้องกันเดารหัสผ่านต่อบัญชี: ใส่รหัสผิดติดกัน 5 ครั้ง → ล็อกบัญชี 15 นาที (ไม่ขึ้นกับ IP)
 * ทุกความพยายามเข้าสู่ระบบบันทึกใน admin_login_log (เวลา IP เบราว์เซอร์ ผลลัพธ์)
 */
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 ชั่วโมง
exports.MAX_FAILED_LOGINS = 5;
exports.LOCK_MINUTES = 15;
const b64 = (s) => Buffer.from(s).toString('base64url');
// ใช้ ADMIN_TOKEN_SECRET เมื่อมี (แนะนำ) — ถ้ายังไม่มีจะถอยกลับไปใช้สูตรเดิมชั่วคราวจน index.js สร้างกุญแจให้
// session_version = 0 ใช้สูตรเดิม (โทเค็นที่ออกก่อนอัปเดตยังใช้ได้ ไม่เด้งออกทุกคน)
const signingKey = (passwordHash, sessionVersion) => {
    const base = config_1.config.adminTokenSecret
        ? `jbics-admin:v2:${config_1.config.adminTokenSecret}:${passwordHash}`
        : `jbics-admin:${config_1.config.db.password}:${passwordHash}`;
    const sv = Number(sessionVersion) || 0;
    return sv ? `${base}:s${sv}` : base;
};
const sign = (body, user) => (0, node_crypto_1.createHmac)('sha256', signingKey(user.password_hash, user.session_version)).update(body).digest('base64url');
/** ผู้ใช้ Admin Portal ที่ใช้งานได้ — ทุกบทบาท (superadmin / admin / editor) ตาม userRoles */
async function findAdmin(where) {
    return (0, db_1.db)('users').where({ ...where, is_active: true }).whereIn('role', roles.STAFF_DB_ROLES).first();
}
/** ข้อมูลผู้ใช้ที่ส่งให้หน้าจอและใช้ตรวจสิทธิ์ (role = ชื่อบทบาท ไม่ใช่ค่าใน DB) */
function present(user) {
    const key = roles.roleKey(user.role);
    return {
        id: user.id,
        email: user.email,
        display_name: user.display_name ?? null,
        role: key,
        role_label: key ? roles.LABELS[key] : null,
        must_change_password: Boolean(user.must_change_password),
    };
}
function issueToken(user) {
    const body = b64(JSON.stringify({ uid: user.id, exp: Date.now() + TOKEN_TTL_MS }));
    return `${body}.${sign(body, user)}`;
}
async function logAttempt(user, email, success, reason, ctx) {
    try {
        await (0, db_1.db)('admin_login_log').insert({
            id: (0, node_crypto_1.randomUUID)(),
            user_id: user?.id ?? null,
            email: String(email ?? '').slice(0, 255) || null,
            user_role: user ? roles.roleKey(user.role) : null,
            success,
            reason,
            ip: ctx?.ip ? String(ctx.ip).slice(0, 64) : null,
            user_agent: ctx?.userAgent ? String(ctx.userAgent).slice(0, 255) : null,
        });
    }
    catch {
        // บันทึกประวัติไม่สำเร็จไม่ควรทำให้การเข้าสู่ระบบล้มเหลว
    }
}
const lockedError = (until) => {
    const mins = Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 60_000));
    return new response_1.AppError(423, 'ACCOUNT_LOCKED', `บัญชีถูกล็อกชั่วคราวเพราะใส่รหัสผ่านผิดหลายครั้ง กรุณารอประมาณ ${mins} นาที หรือติดต่อผู้ดูแลระบบให้ปลดล็อก`, { locked_until: until });
};
let dummyHash;
/**
 * เข้าสู่ระบบ — คืน { token, user } หรือ null (อีเมล/รหัสผ่านไม่ถูกต้อง)
 * โยน ACCOUNT_LOCKED (423) เมื่อบัญชีถูกล็อกอยู่ หรือเพิ่งถูกล็อกจากการผิดครั้งนี้
 */
async function login(email, password, ctx = {}) {
    const addr = String(email ?? '').trim().toLowerCase();
    const user = await (0, db_1.db)('users').where({ email: addr }).whereIn('role', roles.STAFF_DB_ROLES).first();
    if (!user || !user.is_active) {
        // ใช้เวลาเท่ากับกรณีมีผู้ใช้ — กันเดาว่าอีเมลไหนมีอยู่จริง
        dummyHash ??= await bcryptjs_1.default.hash('dummy-password-for-timing', 12);
        await bcryptjs_1.default.compare(password, dummyHash);
        await logAttempt(user ?? null, addr, false, user ? 'inactive' : 'unknown_email', ctx);
        return null;
    }
    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        await logAttempt(user, addr, false, 'locked', ctx);
        throw lockedError(user.locked_until);
    }
    if (!(await bcryptjs_1.default.compare(password, user.password_hash))) {
        const failed = (Number(user.failed_login_count) || 0) + 1;
        if (failed >= exports.MAX_FAILED_LOGINS) {
            const until = new Date(Date.now() + exports.LOCK_MINUTES * 60_000);
            await (0, db_1.db)('users').where({ id: user.id }).update({ failed_login_count: 0, locked_until: until }).catch(() => undefined);
            await logAttempt(user, addr, false, 'locked_now', ctx);
            throw lockedError(until);
        }
        await (0, db_1.db)('users').where({ id: user.id }).update({ failed_login_count: failed }).catch(() => undefined);
        await logAttempt(user, addr, false, 'wrong_password', ctx);
        return null;
    }
    // สำเร็จ: ล้างตัวนับ/การล็อก + บันทึกเวลาเข้าสู่ระบบล่าสุด (ไม่ให้การบันทึกนี้ทำให้การเข้าสู่ระบบล้มเหลว)
    await (0, db_1.db)('users')
        .where({ id: user.id })
        .update({ last_login_at: new Date(), failed_login_count: 0, locked_until: null })
        .catch(() => undefined);
    await logAttempt(user, addr, true, user.must_change_password ? 'ok_must_change' : 'ok', ctx);
    return { token: issueToken(user), user: present(user) };
}
async function verifyToken(token) {
    if (!token)
        return null;
    const [body, sig] = token.split('.');
    if (!body || !sig)
        return null;
    let payload;
    try {
        payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    }
    catch {
        return null;
    }
    if (typeof payload.uid !== 'string' || typeof payload.exp !== 'number' || payload.exp < Date.now())
        return null;
    const user = await findAdmin({ id: payload.uid });
    if (!user)
        return null;
    const expected = Buffer.from(sign(body, user));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !(0, node_crypto_1.timingSafeEqual)(expected, given))
        return null;
    return present(user);
}
//# sourceMappingURL=adminAuthService.js.map
