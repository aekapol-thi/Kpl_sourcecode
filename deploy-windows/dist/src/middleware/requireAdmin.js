"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = requireAdmin;
exports.requireUserManager = requireUserManager;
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
//# sourceMappingURL=requireAdmin.js.map