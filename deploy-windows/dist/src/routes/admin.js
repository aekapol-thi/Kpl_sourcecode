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
const surveyCtl = __importStar(require("../controllers/surveyController"));
const errorHandler_1 = require("../middleware/errorHandler");
const requireAdmin_1 = require("../middleware/requireAdmin");
const users = require("../controllers/userController");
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
// ---------- จัดการผู้ใช้ (superadmin / admin เท่านั้น — ตรวจที่ middleware และตรวจซ้ำใน service) ----------
exports.adminRouter.post('/me/password', (0, errorHandler_1.asyncHandler)(users.changeMyPassword)); // ทุกบทบาท เปลี่ยนรหัสผ่านของตัวเอง
const userManager = requireAdmin_1.requireUserManager;
// เมนูขั้นสูงที่เกี่ยวกับ AI (ตั้งค่าผู้ช่วย AI · แหล่งความรู้ AI) — Superadmin เท่านั้น
const superOnly = requireAdmin_1.requireSuperadmin;
exports.adminRouter.get('/users', userManager, (0, errorHandler_1.asyncHandler)(users.list));
exports.adminRouter.post('/users', userManager, (0, errorHandler_1.asyncHandler)(users.create));
exports.adminRouter.get('/users/audit', userManager, (0, errorHandler_1.asyncHandler)(users.auditLog));
exports.adminRouter.patch('/users/:id', userManager, (0, errorHandler_1.asyncHandler)(users.update));
exports.adminRouter.post('/users/:id/password', userManager, (0, errorHandler_1.asyncHandler)(users.resetPassword));
exports.adminRouter.delete('/users/:id', userManager, (0, errorHandler_1.asyncHandler)(users.remove));
exports.adminRouter.get('/users/logins', userManager, (0, errorHandler_1.asyncHandler)(users.loginLog)); // ประวัติการเข้าสู่ระบบ
exports.adminRouter.get('/users/export/:kind', userManager, (0, errorHandler_1.asyncHandler)(users.exportCsv)); // ส่งออก CSV: users · audit · logins
exports.adminRouter.get('/users/policy', userManager, (0, errorHandler_1.asyncHandler)(users.getPolicy)); // นโยบายบัญชี (ระงับเมื่อไม่ใช้งานนาน)
exports.adminRouter.put('/users/policy', userManager, (0, errorHandler_1.asyncHandler)(users.setPolicy));
exports.adminRouter.post('/users/:id/unlock', userManager, (0, errorHandler_1.asyncHandler)(users.unlock)); // ปลดล็อกบัญชี
exports.adminRouter.post('/users/:id/revoke-sessions', userManager, (0, errorHandler_1.asyncHandler)(users.revokeSessions)); // ออกจากระบบทุกเครื่อง
// แบบสอบถาม: แก้คำถาม · สรุปผล · รายงาน PDF · ล้างคำตอบ
exports.adminRouter.get('/survey', (0, errorHandler_1.asyncHandler)(surveyCtl.getSurvey));
exports.adminRouter.put('/survey', (0, errorHandler_1.asyncHandler)(surveyCtl.saveSurvey));
exports.adminRouter.get('/survey/summary', (0, errorHandler_1.asyncHandler)(surveyCtl.getSummary));
exports.adminRouter.get('/survey/report.pdf', (0, errorHandler_1.asyncHandler)(surveyCtl.downloadReport));
exports.adminRouter.post('/survey/clear', (0, errorHandler_1.asyncHandler)(surveyCtl.clearResponses));
const newsService = require("../services/newsService");
const respond = require("../utils/response");
const bust = () => require("../middleware/cacheMiddleware").invalidateExhibitionCache();
// ข่าวสาร: จัดการได้ทุกบทบาทของ Admin Portal
exports.adminRouter.get('/news', (0, errorHandler_1.asyncHandler)(async (_req, res) => respond.ok(res, await newsService.adminList())));
exports.adminRouter.post('/news', (0, errorHandler_1.asyncHandler)(async (req, res) => { const r = await newsService.adminSave(null, req.body); await bust(); return respond.ok(res, r, undefined, 201); }));
exports.adminRouter.put('/news/:id', (0, errorHandler_1.asyncHandler)(async (req, res) => { const r = await newsService.adminSave(req.params.id, req.body); await bust(); return respond.ok(res, r); }));
exports.adminRouter.delete('/news/:id', (0, errorHandler_1.asyncHandler)(async (req, res) => { const r = await newsService.adminRemove(req.params.id); await bust(); return respond.ok(res, r); }));
// ตารางคะแนนเกม: ดู/ลบรายชื่อ (เช่น ชื่อไม่เหมาะสม) — ลบทั้งตารางเฉพาะ Superadmin
const gameScores = require("../services/gameScoreService");
exports.adminRouter.get('/games/:game/leaderboard', (0, errorHandler_1.asyncHandler)(async (req, res) => respond.ok(res, await gameScores.leaderboard(req.params.game, String(req.query.level ?? '')))));
exports.adminRouter.delete('/games/scores/:id', (0, errorHandler_1.asyncHandler)(async (req, res) => respond.ok(res, { deleted: await gameScores.removeScore(Number(req.params.id)) })));
exports.adminRouter.delete('/games/:game/scores', superOnly, (0, errorHandler_1.asyncHandler)(async (req, res) => respond.ok(res, { deleted: await gameScores.clearScores(req.params.game, req.query.level === undefined ? undefined : String(req.query.level)) })));
exports.adminRouter.get('/exhibitions', (0, errorHandler_1.asyncHandler)(admin.listExhibitions));
exports.adminRouter.patch('/exhibitions/:id', (0, errorHandler_1.asyncHandler)(admin.setPublished));
exports.adminRouter.get('/ai-settings', superOnly, (0, errorHandler_1.asyncHandler)(admin.getAiSettings));
exports.adminRouter.put('/ai-settings', superOnly, (0, errorHandler_1.asyncHandler)(admin.updateAiSettings));
exports.adminRouter.post('/ai-settings/test', superOnly, (0, errorHandler_1.asyncHandler)(admin.testAi));
exports.adminRouter.post('/ai-settings/models', superOnly, (0, errorHandler_1.asyncHandler)(admin.listModels));
// แหล่งความรู้ของ AI
exports.adminRouter.get('/knowledge-sources', superOnly, (0, errorHandler_1.asyncHandler)(admin.listSources));
exports.adminRouter.post('/knowledge-sources/url', superOnly, (0, errorHandler_1.asyncHandler)(admin.addSourceUrl));
exports.adminRouter.post('/knowledge-sources/upload', superOnly, express_1.default.raw({ type: () => true, limit: '16mb' }), (0, errorHandler_1.asyncHandler)(admin.uploadSource));
exports.adminRouter.post('/knowledge-sources/scan-folder', superOnly, (0, errorHandler_1.asyncHandler)(admin.scanSourcesFolder));
exports.adminRouter.post('/knowledge-sources/search', superOnly, (0, errorHandler_1.asyncHandler)(admin.searchSources));
exports.adminRouter.post('/knowledge-sources/:id/refresh', superOnly, (0, errorHandler_1.asyncHandler)(admin.refreshSource));
exports.adminRouter.get('/knowledge-sources/:id/preview', superOnly, (0, errorHandler_1.asyncHandler)(admin.previewSource));
exports.adminRouter.patch('/knowledge-sources/:id', superOnly, (0, errorHandler_1.asyncHandler)(admin.updateSource));
exports.adminRouter.delete('/knowledge-sources/:id', superOnly, (0, errorHandler_1.asyncHandler)(admin.deleteSource));
exports.adminRouter.post('/ai-settings/web-test', superOnly, (0, errorHandler_1.asyncHandler)(admin.testWebSearch));
// นับผู้เข้าชม
exports.adminRouter.get('/visits/summary', (0, errorHandler_1.asyncHandler)(admin.visitsSummary));
// แก้ไขยอดผู้เข้าชมรวม / ตัวเลขรายวัน: เฉพาะ Superadmin
exports.adminRouter.post('/visits/adjust', superOnly, (0, errorHandler_1.asyncHandler)(admin.visitsAdjust));
exports.adminRouter.patch('/visits/daily/:day', superOnly, (0, errorHandler_1.asyncHandler)(admin.visitsSetDay));
exports.adminRouter.put('/visits/settings', (0, errorHandler_1.asyncHandler)(admin.visitsSettings));
exports.adminRouter.post('/visits/reset', superOnly, (0, errorHandler_1.asyncHandler)(admin.visitsReset)); // ล้างสถิติ: Superadmin เท่านั้น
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
// เนื้อหาหน้าแรก
exports.adminRouter.get('/home-history', (0, errorHandler_1.asyncHandler)(admin.getHomeHistory));
exports.adminRouter.put('/home-history', (0, errorHandler_1.asyncHandler)(admin.saveHomeHistory));
//# sourceMappingURL=admin.js.map