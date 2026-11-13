"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = requireAdmin;
const response_1 = require("../utils/response");
const adminAuthService_1 = require("../services/adminAuthService");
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
//# sourceMappingURL=requireAdmin.js.map