"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validatePassword = validatePassword;
exports.listUsers = listUsers;
exports.createUser = createUser;
exports.updateUser = updateUser;
exports.resetPassword = resetPassword;
exports.deleteUser = deleteUser;
exports.changeOwnPassword = changeOwnPassword;
exports.listAudit = listAudit;
exports.unlockUser = unlockUser;
exports.revokeSessions = revokeSessions;
exports.listLogins = listLogins;
exports.exportCsv = exportCsv;
exports.getPolicy = getPolicy;
exports.setPolicy = setPolicy;
exports.suspendInactive = suspendInactive;
const node_crypto_1 = require("node:crypto");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../config/db");
const response_1 = require("../utils/response");
const roles = require("./userRoles");
const adminAuth = require("./adminAuthService");
/**
 * จัดการผู้ใช้ Admin Portal — กฎสิทธิ์บังคับที่เซิร์ฟเวอร์เสมอ (หน้าจอแค่ซ่อนปุ่มให้ตรงกัน)
 *  - ผู้เรียกต้องเป็น superadmin หรือ admin (ตรวจที่ middleware ของเส้นทางแล้ว ตรวจซ้ำที่นี่อีกชั้น)
 *  - admin มองไม่เห็น superadmin: ไม่อยู่ในรายการ แตะต้องไม่ได้ (ตอบ 404 เหมือนไม่มีบัญชีนั้น) และกำหนดบทบาท superadmin ให้ใครไม่ได้
 *  - ห้ามแก้บทบาท/สถานะ/ลบ "ตัวเอง" และต้องเหลือ superadmin ที่ใช้งานได้อย่างน้อย 1 คนเสมอ
 */
const BCRYPT_COST = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validatePassword(password, email) {
    if (typeof password !== 'string' || password.length < 8)
        return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร';
    if (password.length > 72)
        return 'รหัสผ่านยาวเกินไป (ไม่เกิน 72 ตัวอักษร)';
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
        return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
    if (email && password.toLowerCase() === email.toLowerCase())
        return 'รหัสผ่านต้องไม่เหมือนอีเมล';
    return null;
}
const forbidden = (msg) => new response_1.AppError(403, 'FORBIDDEN', msg);
const notFoundUser = () => new response_1.AppError(404, 'USER_NOT_FOUND', 'ไม่พบผู้ใช้งานนี้');
function assertManager(actor) {
    if (!roles.canManageUsers(actor.role))
        throw forbidden('บทบาทของคุณไม่มีสิทธิ์จัดการผู้ใช้งาน');
}
function present(row) {
    const key = roles.roleKey(row.role);
    return {
        id: row.id,
        email: row.email,
        display_name: row.display_name ?? null,
        role: key,
        role_label: key ? roles.LABELS[key] : String(row.role),
        is_active: Boolean(row.is_active),
        last_login_at: row.last_login_at ?? null,
        created_at: row.created_at ?? null,
        // ล็อกอยู่ = เวลาปลดล็อกยังไม่ถึง
        locked_until: row.locked_until && new Date(row.locked_until).getTime() > Date.now() ? row.locked_until : null,
        failed_login_count: Number(row.failed_login_count) || 0,
        must_change_password: Boolean(row.must_change_password),
    };
}
async function audit(actor, action, target, detail) {
    try {
        await (0, db_1.db)('admin_audit_log').insert({
            id: (0, node_crypto_1.randomUUID)(),
            actor_id: actor?.id ?? null,
            actor_email: actor?.email ?? null,
            actor_role: actor?.role ?? null,
            action,
            target_id: target?.id ?? null,
            target_email: target?.email ?? null,
            target_role: target ? roles.roleKey(target.role) : null,
            detail: detail ? JSON.stringify(detail) : null,
        });
    }
    catch {
        // บันทึกประวัติไม่สำเร็จไม่ควรทำให้การทำงานหลักล้มเหลว
    }
}
/** ผู้ใช้ที่ actor "มองเห็น" — ไม่เห็นแปลว่าไม่มีอยู่ */
async function findVisible(actor, id) {
    const row = await (0, db_1.db)('users').where({ id }).whereIn('role', roles.visibleDbRoles(actor.role)).first();
    if (!row)
        throw notFoundUser();
    return row;
}
async function otherActiveSuperadmins(exceptId) {
    const [{ count }] = await (0, db_1.db)('users')
        .where({ role: roles.toDbRole('superadmin'), is_active: true })
        .whereNot({ id: exceptId })
        .count('* as count');
    return Number(count);
}
async function listUsers(actor) {
    assertManager(actor);
    const rows = await (0, db_1.db)('users').whereIn('role', roles.visibleDbRoles(actor.role)).orderBy('created_at');
    return rows.map(present);
}
async function createUser(actor, input) {
    assertManager(actor);
    const email = String(input.email ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 255)
        throw (0, response_1.BadRequest)('รูปแบบอีเมลไม่ถูกต้อง');
    const pwErr = validatePassword(input.password, email);
    if (pwErr)
        throw (0, response_1.BadRequest)(pwErr);
    if (!roles.assignableRoles(actor.role).includes(input.role))
        throw forbidden('คุณไม่มีสิทธิ์กำหนดบทบาทนี้');
    const exists = await (0, db_1.db)('users').whereRaw('LOWER(email) = ?', [email]).first('id');
    if (exists)
        throw new response_1.AppError(409, 'EMAIL_TAKEN', 'อีเมลนี้ถูกใช้งานแล้ว');
    const row = {
        id: (0, node_crypto_1.randomUUID)(),
        email,
        password_hash: await bcryptjs_1.default.hash(input.password, BCRYPT_COST),
        display_name: input.display_name?.trim() || null,
        role: roles.toDbRole(input.role),
        is_active: true,
        must_change_password: true, // ผู้ใช้ต้องตั้งรหัสผ่านของตัวเองเมื่อเข้าสู่ระบบครั้งแรก
    };
    await (0, db_1.db)('users').insert(row);
    await audit(actor, 'user.create', row, { role: input.role });
    return present(await (0, db_1.db)('users').where({ id: row.id }).first());
}
async function updateUser(actor, id, patch) {
    assertManager(actor);
    const target = await findVisible(actor, id);
    const isSelf = target.id === actor.id;
    const update = {};
    const changes = {};
    if (patch.display_name !== undefined) {
        update.display_name = patch.display_name?.trim() || null;
        changes.display_name = update.display_name;
    }
    if (patch.role !== undefined && patch.role !== roles.roleKey(target.role)) {
        if (isSelf)
            throw forbidden('ไม่สามารถเปลี่ยนบทบาทของตัวเองได้');
        if (!roles.assignableRoles(actor.role).includes(patch.role))
            throw forbidden('คุณไม่มีสิทธิ์กำหนดบทบาทนี้');
        if (roles.roleKey(target.role) === 'superadmin' && (await otherActiveSuperadmins(target.id)) === 0)
            throw new response_1.AppError(409, 'LAST_SUPERADMIN', 'ต้องมี Superadmin ที่ใช้งานได้อย่างน้อย 1 คน');
        update.role = roles.toDbRole(patch.role);
        changes.role = patch.role;
    }
    if (patch.is_active !== undefined && Boolean(patch.is_active) !== Boolean(target.is_active)) {
        if (isSelf)
            throw forbidden('ไม่สามารถระงับบัญชีของตัวเองได้');
        if (!patch.is_active && roles.roleKey(target.role) === 'superadmin' && (await otherActiveSuperadmins(target.id)) === 0)
            throw new response_1.AppError(409, 'LAST_SUPERADMIN', 'ต้องมี Superadmin ที่ใช้งานได้อย่างน้อย 1 คน');
        update.is_active = Boolean(patch.is_active);
        changes.is_active = update.is_active;
    }
    if (Object.keys(update).length === 0)
        return present(target);
    update.updated_at = new Date();
    await (0, db_1.db)('users').where({ id }).update(update);
    await audit(actor, 'user.update', target, changes);
    return present(await (0, db_1.db)('users').where({ id }).first());
}
/** ตั้งรหัสผ่านใหม่ให้ผู้อื่น (ผู้ถูกรีเซ็ตจะถูกออกจากระบบทันที เพราะโทเค็นผูกกับรหัสผ่าน) */
async function resetPassword(actor, id, newPassword) {
    assertManager(actor);
    const target = await findVisible(actor, id);
    if (target.id === actor.id)
        throw (0, response_1.BadRequest)('ใช้เมนู “เปลี่ยนรหัสผ่านของฉัน” สำหรับบัญชีตัวเอง');
    const pwErr = validatePassword(newPassword, target.email);
    if (pwErr)
        throw (0, response_1.BadRequest)(pwErr);
    await (0, db_1.db)('users')
        .where({ id })
        .update({
        password_hash: await bcryptjs_1.default.hash(newPassword, BCRYPT_COST),
        must_change_password: true, // ผู้ถูกรีเซ็ตต้องตั้งรหัสใหม่เอง ผู้ดูแลจึงไม่รู้รหัสที่ใช้จริง
        failed_login_count: 0,
        locked_until: null,
        updated_at: new Date(),
    });
    await audit(actor, 'user.reset_password', target);
    return { ok: true };
}
async function deleteUser(actor, id) {
    assertManager(actor);
    const target = await findVisible(actor, id);
    if (target.id === actor.id)
        throw forbidden('ไม่สามารถลบบัญชีของตัวเองได้');
    if (roles.roleKey(target.role) === 'superadmin' && target.is_active && (await otherActiveSuperadmins(target.id)) === 0)
        throw new response_1.AppError(409, 'LAST_SUPERADMIN', 'ต้องมี Superadmin ที่ใช้งานได้อย่างน้อย 1 คน');
    await (0, db_1.db)('users').where({ id }).del();
    await audit(actor, 'user.delete', target);
    return { ok: true };
}
/** เปลี่ยนรหัสผ่านของตัวเอง (ทุกบทบาท) — ต้องยืนยันรหัสผ่านเดิม แล้วออกโทเค็นใหม่ให้ใช้งานต่อได้ */
async function changeOwnPassword(actor, current, next) {
    const row = await (0, db_1.db)('users').where({ id: actor.id }).first();
    if (!row || !(await bcryptjs_1.default.compare(String(current ?? ''), row.password_hash)))
        throw new response_1.AppError(400, 'WRONG_PASSWORD', 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
    const pwErr = validatePassword(next, row.email);
    if (pwErr)
        throw (0, response_1.BadRequest)(pwErr);
    if (await bcryptjs_1.default.compare(next, row.password_hash))
        throw (0, response_1.BadRequest)('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม');
    const hash = await bcryptjs_1.default.hash(next, BCRYPT_COST);
    await (0, db_1.db)('users').where({ id: row.id }).update({ password_hash: hash, must_change_password: false, updated_at: new Date() });
    await audit(actor, 'user.change_own_password', row);
    const fresh = { ...row, password_hash: hash, must_change_password: false };
    return { token: adminAuth.issueToken(fresh), user: adminAuth.present(fresh) };
}
/** ประวัติการจัดการผู้ใช้ — admin ไม่เห็นรายการที่เกี่ยวกับ superadmin */
async function listAudit(actor, limit = 50) {
    assertManager(actor);
    const q = (0, db_1.db)('admin_audit_log').orderBy('created_at', 'desc').limit(Math.min(200, Math.max(1, limit)));
    if (actor.role !== 'superadmin') {
        q.where((b) => b.whereNull('actor_role').orWhereNot('actor_role', 'superadmin'));
        q.where((b) => b.whereNull('target_role').orWhereNot('target_role', 'superadmin'));
    }
    const rows = await q;
    return rows.map((r) => ({
        id: r.id,
        actor_email: r.actor_email,
        action: r.action,
        target_email: r.target_email,
        detail: r.detail ? safeJson(r.detail) : null,
        created_at: r.created_at,
    }));
}
/** ปลดล็อกบัญชีที่ถูกล็อกจากการใส่รหัสผิดหลายครั้ง */
async function unlockUser(actor, id) {
    assertManager(actor);
    const target = await findVisible(actor, id);
    await (0, db_1.db)('users').where({ id }).update({ locked_until: null, failed_login_count: 0, updated_at: new Date() });
    await audit(actor, 'user.unlock', target);
    return present(await (0, db_1.db)('users').where({ id }).first());
}
/**
 * ออกจากระบบทุกเครื่อง: เพิ่ม session_version → โทเค็นทุกใบของบัญชีนี้ใช้ไม่ได้ทันที (ไม่ต้องเปลี่ยนรหัสผ่าน)
 * สั่งกับบัญชีตัวเองได้ด้วย — คืนโทเค็นใหม่ให้เครื่องที่สั่งใช้งานต่อ
 */
async function revokeSessions(actor, id) {
    assertManager(actor);
    const target = await findVisible(actor, id);
    const next = (Number(target.session_version) || 0) + 1;
    await (0, db_1.db)('users').where({ id }).update({ session_version: next, updated_at: new Date() });
    await audit(actor, 'user.revoke_sessions', target);
    if (target.id === actor.id)
        return { ok: true, token: adminAuth.issueToken({ ...target, session_version: next }) };
    return { ok: true };
}
/** ประวัติการเข้าสู่ระบบ (สำเร็จ/ล้มเหลว) — admin ไม่เห็นรายการของบัญชี superadmin */
async function listLogins(actor, opts = {}) {
    assertManager(actor);
    const limit = Math.min(opts.max ?? 500, Math.max(1, Number(opts.limit) || 100));
    const q = (0, db_1.db)('admin_login_log').orderBy('created_at', 'desc').limit(limit);
    if (opts.userId)
        q.where({ user_id: opts.userId });
    if (opts.failedOnly)
        q.where({ success: false });
    if (actor.role !== 'superadmin')
        q.where((b) => b.whereNull('user_role').orWhereNot('user_role', 'superadmin'));
    const rows = await q;
    return rows.map((r) => ({
        id: r.id,
        user_id: r.user_id,
        email: r.email,
        success: Boolean(r.success),
        reason: r.reason,
        ip: r.ip,
        user_agent: r.user_agent,
        created_at: r.created_at,
    }));
}
// ---------------------------------------------------------------------------
// ส่งออก CSV (รายชื่อผู้ใช้ · ประวัติการจัดการผู้ใช้ · ประวัติการเข้าสู่ระบบ)
// ---------------------------------------------------------------------------
const ACTION_TH = {
    'user.create': 'สร้างผู้ใช้',
    'user.update': 'แก้ไขผู้ใช้',
    'user.delete': 'ลบผู้ใช้',
    'user.reset_password': 'รีเซ็ตรหัสผ่านให้',
    'user.change_own_password': 'เปลี่ยนรหัสผ่านของตนเอง',
    'user.unlock': 'ปลดล็อกบัญชี',
    'user.revoke_sessions': 'สั่งออกจากระบบทุกเครื่อง',
    'user.auto_suspend': 'ระงับอัตโนมัติ (ไม่ได้ใช้งานนาน)',
    'policy.update': 'แก้นโยบายบัญชี',
};
const LOGIN_TH = {
    ok: 'สำเร็จ',
    ok_must_change: 'สำเร็จ (ต้องตั้งรหัสใหม่)',
    wrong_password: 'รหัสผ่านผิด',
    locked: 'บัญชีถูกล็อกอยู่',
    locked_now: 'รหัสผิดครบ 5 ครั้ง ล็อก 15 นาที',
    unknown_email: 'ไม่มีอีเมลนี้ในระบบ',
    inactive: 'บัญชีถูกระงับ',
};
/** ค่าในเซลล์ CSV: ใส่เครื่องหมายคำพูดเมื่อจำเป็น และกันสูตร Excel (=, +, -, @) ที่อาจถูกฝังมากับข้อมูล */
function cell(v) {
    if (v === null || v === undefined)
        return '';
    let s = v instanceof Date ? v.toISOString() : String(v);
    if (/^[=+\-@\t\r]/.test(s))
        s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const iso = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 19) : '');
function toCsv(header, rows) {
    // BOM ให้ Excel อ่านภาษาไทยถูกต้อง · ขึ้นบรรทัดแบบ CRLF
    return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
async function exportCsv(actor, kind) {
    assertManager(actor);
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === 'users') {
        const users = await listUsers(actor);
        return {
            filename: `users-${stamp}.csv`,
            csv: toCsv(['อีเมล', 'ชื่อที่แสดง', 'บทบาท', 'สถานะ', 'ล็อกอยู่ถึง', 'ต้องตั้งรหัสใหม่', 'รหัสผิดติดกัน', 'เข้าสู่ระบบล่าสุด (UTC)', 'สร้างเมื่อ (UTC)'], users.map((u) => [
                u.email,
                u.display_name ?? '',
                u.role_label,
                u.is_active ? 'ใช้งาน' : 'ระงับ',
                iso(u.locked_until),
                u.must_change_password ? 'ใช่' : '',
                u.failed_login_count || '',
                iso(u.last_login_at),
                iso(u.created_at),
            ])),
        };
    }
    if (kind === 'audit') {
        const q = (0, db_1.db)('admin_audit_log').orderBy('created_at', 'desc').limit(10000);
        if (actor.role !== 'superadmin') {
            q.where((b) => b.whereNull('actor_role').orWhereNot('actor_role', 'superadmin'));
            q.where((b) => b.whereNull('target_role').orWhereNot('target_role', 'superadmin'));
        }
        const rows = await q;
        return {
            filename: `user-audit-${stamp}.csv`,
            csv: toCsv(['เวลา (UTC)', 'ผู้ดำเนินการ', 'การกระทำ', 'ผู้ใช้ที่ถูกจัดการ', 'รายละเอียด'], rows.map((r) => [
                iso(r.created_at),
                r.actor_email ?? 'ระบบ',
                ACTION_TH[r.action] ?? r.action,
                r.target_email ?? '',
                r.detail ?? '',
            ])),
        };
    }
    if (kind === 'logins') {
        const rows = await listLogins(actor, { limit: 10000, max: 10000 });
        return {
            filename: `login-history-${stamp}.csv`,
            csv: toCsv(['เวลา (UTC)', 'อีเมล', 'ผล', 'รายละเอียด', 'IP', 'เบราว์เซอร์ (User-Agent)'], rows.map((r) => [
                iso(r.created_at),
                r.email ?? '',
                r.success ? 'สำเร็จ' : 'ไม่สำเร็จ',
                LOGIN_TH[r.reason] ?? r.reason ?? '',
                r.ip ?? '',
                r.user_agent ?? '',
            ])),
        };
    }
    throw (0, response_1.BadRequest)('ประเภทไฟล์ส่งออกไม่ถูกต้อง (users · audit · logins)');
}
// ---------------------------------------------------------------------------
// นโยบายบัญชี: ระงับบัญชีที่ไม่ได้เข้าสู่ระบบนานเกิน N วันอัตโนมัติ (0 = ปิด)
//  - ไม่ระงับ Superadmin (กันระบบไม่มีผู้ดูแลสูงสุดเหลือ)
//  - บัญชีที่ยังไม่เคยเข้าสู่ระบบ นับจากวันที่สร้าง
// ---------------------------------------------------------------------------
const POLICY_KEY = 'users.inactive_days';
const INACTIVE_CHOICES = [0, 30, 60, 90, 180, 365];
async function readInactiveDays() {
    try {
        const row = await (0, db_1.db)('app_settings').where({ key: POLICY_KEY }).first('value');
        const n = Number(row ? JSON.parse(row.value) : 0);
        return INACTIVE_CHOICES.includes(n) ? n : 0;
    }
    catch {
        return 0;
    }
}
async function getPolicy(actor) {
    assertManager(actor);
    return { inactive_days: await readInactiveDays(), choices: INACTIVE_CHOICES };
}
async function setPolicy(actor, input) {
    assertManager(actor);
    const n = Number(input?.inactive_days);
    if (!INACTIVE_CHOICES.includes(n))
        throw (0, response_1.BadRequest)(`จำนวนวันต้องเป็น ${INACTIVE_CHOICES.join(' / ')} (0 = ปิด)`);
    await db_1.db.transaction(async (trx) => {
        await trx('app_settings').where({ key: POLICY_KEY }).del();
        await trx('app_settings').insert({ key: POLICY_KEY, value: JSON.stringify(n), updated_at: new Date() });
    });
    await audit(actor, 'policy.update', null, { inactive_days: n });
    const suspended = n ? await suspendInactive() : [];
    return { inactive_days: n, choices: INACTIVE_CHOICES, suspended: suspended.length };
}
/** ระงับบัญชีที่ไม่ได้ใช้งานเกินกำหนด — เรียกตอนเริ่มบริการ ทุก 6 ชั่วโมง และเมื่อแก้นโยบาย คืนรายการอีเมลที่ถูกระงับ */
async function suspendInactive(now = new Date()) {
    const days = await readInactiveDays();
    if (!days)
        return [];
    const cutoff = new Date(now.getTime() - days * 86400000);
    const rows = await (0, db_1.db)('users')
        .where({ is_active: true })
        .whereIn('role', roles.STAFF_DB_ROLES.filter((r) => roles.roleKey(r) !== 'superadmin'))
        .where((b) => b.where('last_login_at', '<', cutoff).orWhere((c) => c.whereNull('last_login_at').where('created_at', '<', cutoff)));
    for (const row of rows) {
        await (0, db_1.db)('users').where({ id: row.id }).update({ is_active: false, updated_at: new Date() });
        await audit(null, 'user.auto_suspend', row, { inactive_days: days, last_login_at: row.last_login_at ?? null });
    }
    return rows.map((r) => r.email);
}
function safeJson(s) {
    try {
        return JSON.parse(s);
    }
    catch {
        return null;
    }
}
