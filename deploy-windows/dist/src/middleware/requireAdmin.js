"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = requireAdmin;
exports.requireUserManager = requireUserManager;
exports.requireSuperadmin = requireSuperadmin;
const response_1 = require("../utils/response");
const adminAuthService_1 = require("../services/adminAuthService");
const userRoles_1 = require("../services/userRoles");
/** ต้องมี header Authorization: Bearer <token> ที่ได้จาก /api/admin/login */
async function requireAdmin(req, _res, next) {
    try {
        const header = req.header('authorization') ?? '';
        const token = header.startsWith('Bearer ') ? header.slice(7) : undefined;
        const admin = await (0, adminAuthService_1.verifyToken)(token);
        if (!admin)
            return next(new response_1.AppError(401, 'UNAUTHORIZED', 'กรุณาเข้าสู่ระบบผู้ดูแลอีกครั้ง'));
        req.admin = admin;
        // บัญชีที่ผู้ดูแลสร้าง/รีเซ็ตรหัสให้: ต้องตั้งรหัสผ่านใหม่ก่อน — ระหว่างนี้ใช้ได้เฉพาะดูข้อมูลตัวเองและเปลี่ยนรหัสผ่าน
        if (admin.must_change_password) {
            const path = req.path.replace(/\/+$/, '');
            const allowed = (req.method === 'GET' && path === '/me') || (req.method === 'POST' && path === '/me/password');
            if (!allowed)
                return next(new response_1.AppError(403, 'MUST_CHANGE_PASSWORD', 'กรุณาตั้งรหัสผ่านใหม่ก่อนใช้งานระบบ'));
        }
        next();
    }
    catch (err) {
        next(err);
    }
}
/** เฉพาะ superadmin และ admin จัดการผู้ใช้ได้ (editor ถูกปฏิเสธ) — ใช้หลัง requireAdmin */
function requireUserManager(req, _res, next) {
    if (!(0, userRoles_1.canManageUsers)(req.admin?.role))
        return next(new response_1.AppError(403, 'FORBIDDEN', 'บทบาทของคุณไม่มีสิทธิ์จัดการผู้ใช้งาน'));
    next();
}
/** เฉพาะ Superadmin — ใช้กับเมนูขั้นสูงที่เกี่ยวกับ AI (ตั้งค่าผู้ช่วย AI · แหล่งความรู้ AI) */
function requireSuperadmin(req, _res, next) {
    if (req.admin?.role !== 'superadmin')
        return next(new response_1.AppError(403, 'FORBIDDEN', 'เมนูนี้สำหรับ Superadmin เท่านั้น'));
    next();
}
//# sourceMappingURL=requireAdmin.js.map