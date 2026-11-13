"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatLimiter = exports.publicLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const config_1 = require("../config");
const message = {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'คำขอถี่เกินไป กรุณาลองใหม่อีกครั้ง / Too many requests' },
};
exports.publicLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60_000,
    limit: config_1.config.rateLimit.publicPerMin,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message,
});
/** เข้มกว่า เพราะทุก request คือค่าใช้จ่าย BytePlus API */
exports.chatLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60_000,
    limit: config_1.config.rateLimit.chatPerMin,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message,
});
//# sourceMappingURL=rateLimit.js.map