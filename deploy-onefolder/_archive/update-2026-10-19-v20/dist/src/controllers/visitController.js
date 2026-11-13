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
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicSummary = exports.hit = void 0;
const zod_1 = require("zod");
const response_1 = require("../utils/response");
const visits = __importStar(require("../services/visitService"));
const hitSchema = zod_1.z.object({
    visitor_id: zod_1.z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
    path: zod_1.z.string().max(200),
    lang: zod_1.z.string().max(8).optional(),
});
/** หน้าเว็บเรียกทุกครั้งที่เปิดหน้า — นับผู้เข้าชมไม่ซ้ำต่อวัน + การเปิดหน้า */
const hit = async (req, res) => {
    const parsed = hitSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('invalid');
    const r = await visits.recordHit({
        visitorId: parsed.data.visitor_id,
        path: parsed.data.path,
        lang: parsed.data.lang,
        userAgent: req.header('user-agent'),
    });
    return (0, response_1.ok)(res, r, undefined, 202);
};
exports.hit = hit;
/** ยอดผู้เข้าชมรวมสำหรับแสดงบนหน้าเว็บ */
const publicSummary = async (_req, res) => (0, response_1.ok)(res, await visits.publicSummary());
exports.publicSummary = publicSummary;
//# sourceMappingURL=visitController.js.map