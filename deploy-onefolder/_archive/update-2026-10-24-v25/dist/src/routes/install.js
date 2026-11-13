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
exports.installRouter = void 0;
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const installController = __importStar(require("../controllers/installController"));
const errorHandler_1 = require("../middleware/errorHandler");
exports.installRouter = (0, express_1.Router)();
// ตัวติดตั้งยิงได้บ่อยกว่า endpoint ทั่วไปเล็กน้อยตอนทดสอบเชื่อมต่อ DB แต่ยังต้องจำกัดไว้กันโจมตี
const installLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
});
exports.installRouter.use(installLimiter);
exports.installRouter.get('/status', (0, errorHandler_1.asyncHandler)(installController.getStatus));
exports.installRouter.post('/reinstall-auth', (0, errorHandler_1.asyncHandler)(installController.reinstallAuth));
exports.installRouter.post('/test-db', (0, errorHandler_1.asyncHandler)(installController.testDb));
exports.installRouter.post('/migrate', (0, errorHandler_1.asyncHandler)(installController.runMigrations));
exports.installRouter.post('/finish', (0, errorHandler_1.asyncHandler)(installController.finishInstall));
exports.installRouter.post('/sync-content', (0, errorHandler_1.asyncHandler)(installController.syncContentNow));
//# sourceMappingURL=install.js.map