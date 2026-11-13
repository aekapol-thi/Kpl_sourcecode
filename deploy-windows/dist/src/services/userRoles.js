"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LABELS = exports.STAFF_DB_ROLES = void 0;
exports.roleKey = roleKey;
exports.toDbRole = toDbRole;
exports.canManageUsers = canManageUsers;
exports.assignableRoles = assignableRoles;
exports.visibleDbRoles = visibleDbRoles;
/**
 * บทบาทผู้ใช้งาน Admin Portal
 *
 *   superadmin  ทำได้ทุกอย่าง (ผู้ที่สร้างตอนติดตั้ง)
 *   admin       ทำได้ทุกอย่างเหมือน superadmin แต่ "มองไม่เห็น" บัญชี superadmin (ไม่เห็นในรายการ แก้/ลบ/รีเซ็ตรหัสไม่ได้ สร้างไม่ได้)
 *   editor      ทำได้ทุกอย่าง ยกเว้นจัดการผู้ใช้
 *
 * ค่าที่เก็บในตาราง users.role (ใช้ enum เดิมของระบบ เพื่อไม่ให้กระทบตัวติดตั้ง ซึ่งนับผู้ใช้ role = 'admin' ว่าติดตั้งแล้ว):
 *   'admin'   = superadmin  (ผู้ดูแลที่ตัวติดตั้งสร้างให้)
 *   'manager' = admin       (เพิ่มใหม่ด้วย migration 20261101000000_user_management)
 *   'curator' = editor
 * โค้ดส่วนอื่นและหน้าจอใช้ "ชื่อบทบาท" (superadmin / admin / editor) เท่านั้น แปลงที่ไฟล์นี้ไฟล์เดียว
 */
const DB_TO_KEY = { admin: 'superadmin', manager: 'admin', curator: 'editor' };
const KEY_TO_DB = { superadmin: 'admin', admin: 'manager', editor: 'curator' };
exports.STAFF_DB_ROLES = Object.keys(DB_TO_KEY);
exports.LABELS = { superadmin: 'Superadmin', admin: 'Administrator', editor: 'Editor' };
function roleKey(dbRole) {
    return DB_TO_KEY[dbRole] ?? null;
}
function toDbRole(key) {
    return KEY_TO_DB[key] ?? null;
}
/** จัดการผู้ใช้ได้เฉพาะ superadmin และ admin */
function canManageUsers(key) {
    return key === 'superadmin' || key === 'admin';
}
/** บทบาทที่ผู้ใช้งานคนนี้ "กำหนดให้ผู้อื่น" ได้ — admin กำหนด superadmin ไม่ได้ */
function assignableRoles(actorKey) {
    return actorKey === 'superadmin' ? ['superadmin', 'admin', 'editor'] : ['admin', 'editor'];
}
/** ค่า users.role ที่ผู้ใช้งานคนนี้ "มองเห็น" — admin มองไม่เห็น superadmin */
function visibleDbRoles(actorKey) {
    return actorKey === 'superadmin' ? exports.STAFF_DB_ROLES : exports.STAFF_DB_ROLES.filter((r) => DB_TO_KEY[r] !== 'superadmin');
}
