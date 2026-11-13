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
exports.getSummary = exports.trackEvents = exports.getOneTranslation = exports.getTranslations = void 0;
const zod_1 = require("zod");
const analytics = __importStar(require("../services/analyticsService"));
const translationService_1 = require("../services/translationService");
const response_1 = require("../utils/response");
const config_1 = require("../config");
// ---------- translations ----------
const getTranslations = async (req, res) => {
    const lang = req.params.language;
    if (!config_1.SUPPORTED_LANGUAGES.includes(lang))
        throw (0, response_1.BadRequest)(`Unsupported language "${lang}"`);
    return (0, response_1.ok)(res, await (0, translationService_1.getAllTranslations)(lang));
};
exports.getTranslations = getTranslations;
const getOneTranslation = async (req, res) => {
    const { type, id, language } = req.params;
    if (!config_1.SUPPORTED_LANGUAGES.includes(language))
        throw (0, response_1.BadRequest)(`Unsupported language "${language}"`);
    return (0, response_1.ok)(res, await (0, translationService_1.getEntityTranslation)(type, id, language));
};
exports.getOneTranslation = getOneTranslation;
// ---------- analytics ----------
const eventSchema = zod_1.z.object({
    session_id: zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'session_id ไม่ถูกต้อง'),
    event_type: zod_1.z.string().min(1).max(64),
    room_id: zod_1.z.string().uuid().optional(),
    exhibit_id: zod_1.z.string().uuid().optional(),
    duration_seconds: zod_1.z.number().int().min(0).max(86_400).optional(),
    payload: zod_1.z.record(zod_1.z.unknown()).optional(),
});
const trackSchema = zod_1.z.union([eventSchema, zod_1.z.object({ events: zod_1.z.array(eventSchema).max(50) })]);
const trackEvents = async (req, res) => {
    const parsed = trackSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('Invalid analytics payload', parsed.error.flatten());
    const raw = 'events' in parsed.data ? parsed.data.events : [parsed.data];
    const count = await analytics.track(raw.map((e) => ({
        sessionId: e.session_id,
        eventType: e.event_type,
        userAgent: req.header('user-agent'),
        language: req.language,
        roomId: e.room_id,
        exhibitId: e.exhibit_id,
        durationSeconds: e.duration_seconds,
        payload: e.payload,
    })));
    return (0, response_1.ok)(res, { tracked: count }, undefined, 202);
};
exports.trackEvents = trackEvents;
const getSummary = async (req, res) => {
    const days = Math.min(Math.max(Number(req.query.days ?? 30), 1), 365);
    return (0, response_1.ok)(res, await analytics.summary(days));
};
exports.getSummary = getSummary;
//# sourceMappingURL=miscController.js.map