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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRouter = void 0;
const express_1 = __importStar(require("express"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const admin = __importStar(require("../controllers/adminController"));
const errorHandler_1 = require("../middleware/errorHandler");
const requireAdmin_1 = require("../middleware/requireAdmin");
exports.adminRouter = (0, express_1.Router)();
// กันเดารหัสผ่าน: เข้าสู่ระบบได้ไม่เกิน 10 ครั้ง / 15 นาที / IP
const loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60_000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: { code: 'TOO_MANY_ATTEMPTS', message: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาที' } },
});
exports.adminRouter.post('/login', loginLimiter, (0, errorHandler_1.asyncHandler)(admin.login));
exports.adminRouter.use((0, errorHandler_1.asyncHandler)(requireAdmin_1.requireAdmin));
exports.adminRouter.get('/me', (0, errorHandler_1.asyncHandler)(admin.me));
exports.adminRouter.get('/exhibitions', (0, errorHandler_1.asyncHandler)(admin.listExhibitions));
exports.adminRouter.patch('/exhibitions/:id', (0, errorHandler_1.asyncHandler)(admin.setPublished));
exports.adminRouter.get('/ai-settings', (0, errorHandler_1.asyncHandler)(admin.getAiSettings));
exports.adminRouter.put('/ai-settings', (0, errorHandler_1.asyncHandler)(admin.updateAiSettings));
exports.adminRouter.post('/ai-settings/test', (0, errorHandler_1.asyncHandler)(admin.testAi));
exports.adminRouter.post('/ai-settings/models', (0, errorHandler_1.asyncHandler)(admin.listModels));
// แหล่งความรู้ของ AI
exports.adminRouter.get('/knowledge-sources', (0, errorHandler_1.asyncHandler)(admin.listSources));
exports.adminRouter.post('/knowledge-sources/url', (0, errorHandler_1.asyncHandler)(admin.addSourceUrl));
exports.adminRouter.post('/knowledge-sources/upload', express_1.default.raw({ type: () => true, limit: '16mb' }), (0, errorHandler_1.asyncHandler)(admin.uploadSource));
exports.adminRouter.post('/knowledge-sources/scan-folder', (0, errorHandler_1.asyncHandler)(admin.scanSourcesFolder));
exports.adminRouter.post('/knowledge-sources/search', (0, errorHandler_1.asyncHandler)(admin.searchSources));
exports.adminRouter.post('/knowledge-sources/:id/refresh', (0, errorHandler_1.asyncHandler)(admin.refreshSource));
exports.adminRouter.get('/knowledge-sources/:id/preview', (0, errorHandler_1.asyncHandler)(admin.previewSource));
exports.adminRouter.patch('/knowledge-sources/:id', (0, errorHandler_1.asyncHandler)(admin.updateSource));
exports.adminRouter.delete('/knowledge-sources/:id', (0, errorHandler_1.asyncHandler)(admin.deleteSource));
exports.adminRouter.post('/ai-settings/web-test', (0, errorHandler_1.asyncHandler)(admin.testWebSearch));
// นับผู้เข้าชม
exports.adminRouter.get('/visits/summary', (0, errorHandler_1.asyncHandler)(admin.visitsSummary));
exports.adminRouter.post('/visits/adjust', (0, errorHandler_1.asyncHandler)(admin.visitsAdjust));
exports.adminRouter.patch('/visits/daily/:day', (0, errorHandler_1.asyncHandler)(admin.visitsSetDay));
exports.adminRouter.put('/visits/settings', (0, errorHandler_1.asyncHandler)(admin.visitsSettings));
exports.adminRouter.post('/visits/reset', (0, errorHandler_1.asyncHandler)(admin.visitsReset));
// จัดวางภาพ / ชิ้นงานบนผนัง
exports.adminRouter.get('/exhibitions/:id/layout', (0, errorHandler_1.asyncHandler)(admin.getLayout));
exports.adminRouter.post('/exhibits', (0, errorHandler_1.asyncHandler)(admin.createExhibit));
exports.adminRouter.put('/exhibits/:id', (0, errorHandler_1.asyncHandler)(admin.updateExhibit));
exports.adminRouter.delete('/exhibits/:id', (0, errorHandler_1.asyncHandler)(admin.removeExhibit));
exports.adminRouter.post('/uploads/image', express_1.default.raw({ type: () => true, limit: '9mb' }), (0, errorHandler_1.asyncHandler)(admin.uploadImage));
// ห้องจัดแสดง / ประตูเชื่อมห้อง
exports.adminRouter.post('/rooms', (0, errorHandler_1.asyncHandler)(admin.createRoom));
exports.adminRouter.put('/rooms/:id', (0, errorHandler_1.asyncHandler)(admin.updateRoom));
exports.adminRouter.delete('/rooms/:id', (0, errorHandler_1.asyncHandler)(admin.removeRoom));
// แปลภาษาไทย → อังกฤษ/จีน ด้วย BytePlus
exports.adminRouter.post('/translate', (0, errorHandler_1.asyncHandler)(admin.aiTranslate));
//# sourceMappingURL=admin.js.map