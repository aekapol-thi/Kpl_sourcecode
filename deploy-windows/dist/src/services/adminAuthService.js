"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
exports.verifyToken = verifyToken;
exports.issueToken = issueToken;
const node_crypto_1 = require("node:crypto");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../config/db");
const config_1 = require("../config");
const roles = require("./userRoles");
/**
 * โทเค็นเข้าสู่ระบบ Admin Portal แบบลงลายเซ็น (ไม่ต้องเก็บ session ในหน่วยความจำ)
 * — ใช้ได้แม้ Plesk/Passenger รันแอปหลาย process หรือรีสตาร์ต
 * — กุญแจลงลายเซ็นผูกกับ password hash ของผู้ใช้ เปลี่ยนรหัสผ่านเมื่อไหร่ โทเค็นเก่าใช้ไม่ได้ทันที
 */
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 ชั่วโมง
const b64 = (s) => Buffer.from(s).toString('base64url');
// ใช้ ADMIN_TOKEN_SECRET เมื่อมี (แนะนำ) — ถ้ายังไม่มีจะถอยกลับไปใช้สูตรเดิมชั่วคราวจน index.js สร้างกุญแจให้
const signingKey = (passwordHash) => config_1.config.adminTokenSecret
    ? `jbics-admin:v2:${config_1.config.adminTokenSecret}:${passwordHash}`
    : `jbics-admin:${config_1.config.db.password}:${passwordHash}`;
const sign = (body, passwordHash) => (0, node_crypto_1.createHmac)('sha256', signingKey(passwordHash)).update(body).digest('base64url');
/** ผู้ใช้ Admin Portal ที่ใช้งานได้ — ทุกบทบาท (superadmin / admin / editor) ตาม userRoles */
async function findAdmin(where) {
    return (0, db_1.db)('users').where({ ...where, is_active: true }).whereIn('role', roles.STAFF_DB_ROLES).first();
}
/** ข้อมูลผู้ใช้ที่ส่งให้หน้าจอและใช้ตรวจสิทธิ์ (role = ชื่อบทบาท ไม่ใช่ค่าใน DB) */
function present(user) {
    const key = roles.roleKey(user.role);
    return { id: user.id, email: user.email, display_name: user.display_name ?? null, role: key, role_label: key ? roles.LABELS[key] : null };
}
function issueToken(user) {
    const body = b64(JSON.stringify({ uid: user.id, exp: Date.now() + TOKEN_TTL_MS }));
    return `${body}.${sign(body, user.password_hash)}`;
}
let dummyHash;
async function login(email, password) {
    const user = await findAdmin({ email: email.trim().toLowerCase() });
    if (!user) {
        // ใช้เวลาเท่ากับกรณีมีผู้ใช้ — กันเดาว่าอีเมลไหนมีอยู่จริง
        dummyHash ??= await bcryptjs_1.default.hash('dummy-password-for-timing', 12);
        await bcryptjs_1.default.compare(password, dummyHash);
        return null;
    }
    if (!(await bcryptjs_1.default.compare(password, user.password_hash)))
        return null;
    // บันทึกเวลาเข้าสู่ระบบล่าสุด (ไม่ให้การบันทึกนี้ทำให้การเข้าสู่ระบบล้มเหลว)
    await (0, db_1.db)('users').where({ id: user.id }).update({ last_login_at: new Date() }).catch(() => undefined);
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
    const expected = Buffer.from(sign(body, user.password_hash));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !(0, node_crypto_1.timingSafeEqual)(expected, given))
        return null;
    return present(user);
}
//# sourceMappingURL=adminAuthService.js.map