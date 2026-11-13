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
exports.getSuggestions = exports.deleteHistory = exports.getHistory = exports.postMessage = void 0;
const zod_1 = require("zod");
const chatService = __importStar(require("../services/chatService"));
const byteplusService_1 = require("../services/byteplusService");
const response_1 = require("../utils/response");
const messageSchema = zod_1.z.object({
    message: zod_1.z.string().min(1).max(1000),
    session_id: zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'session_id ไม่ถูกต้อง'),
    room_id: zod_1.z.string().uuid().optional(),
    exhibit_id: zod_1.z.string().uuid().optional(),
});
const postMessage = async (req, res) => {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('Invalid chat payload', parsed.error.flatten());
    const { message, session_id, room_id, exhibit_id } = parsed.data;
    const result = await chatService.handleMessage({
        sessionId: session_id,
        message,
        language: req.language,
        roomId: room_id,
        exhibitId: exhibit_id,
    });
    return (0, response_1.ok)(res, result);
};
exports.postMessage = postMessage;
const SESSION_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sessionIdOf = (req) => {
    const id = String(req.params.session_id ?? '');
    if (!SESSION_RE.test(id))
        throw (0, response_1.BadRequest)('session_id ไม่ถูกต้อง');
    return id;
};
const getHistory = async (req, res) => (0, response_1.ok)(res, await chatService.getHistory(sessionIdOf(req)));
exports.getHistory = getHistory;
const deleteHistory = async (req, res) => {
    const deleted = await chatService.clearHistory(sessionIdOf(req));
    return (0, response_1.ok)(res, { deleted });
};
exports.deleteHistory = deleteHistory;
const getSuggestions = async (req, res) => (0, response_1.ok)(res, (0, byteplusService_1.suggestedQuestions)(req.language, {
    exhibitTitle: req.query.exhibit_title,
    roomName: req.query.room_name,
}));
exports.getSuggestions = getSuggestions;
//# sourceMappingURL=chatController.js.map