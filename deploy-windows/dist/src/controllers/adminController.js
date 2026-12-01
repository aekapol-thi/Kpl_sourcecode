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
exports.saveHomeHistory = exports.getHomeHistory = exports.aiTranslate = exports.removeRoom = exports.updateRoom = exports.createRoom = exports.uploadImage = exports.removeExhibit = exports.updateExhibit = exports.createExhibit = exports.getLayout = exports.visitsReset = exports.visitsSettings = exports.visitsSetDay = exports.visitsAdjust = exports.visitsSummary = exports.testWebSearch = exports.searchSources = exports.scanSourcesFolder = exports.previewSource = exports.deleteSource = exports.updateSource = exports.refreshSource = exports.uploadSource = exports.addSourceUrl = exports.listSources = exports.listModels = exports.testAi = exports.updateAiSettings = exports.getAiSettings = exports.setPublished = exports.listExhibitions = exports.me = exports.login = void 0;
const zod_1 = require("zod");
const db_1 = require("../config/db");
const response_1 = require("../utils/response");
const adminAuth = __importStar(require("../services/adminAuthService"));
const cacheMiddleware_1 = require("../middleware/cacheMiddleware");
const settings = __importStar(require("../services/settingsService"));
const visits = __importStar(require("../services/visitService"));
const webSearch = __importStar(require("../services/webSearchService"));
const byteplusService_1 = require("../services/byteplusService");
const ingest = __importStar(require("../services/sourceIngestService"));
const knowledgeService_1 = require("../services/knowledgeService");
const layout = __importStar(require("../services/layoutService"));
const roomsAdmin = __importStar(require("../services/roomAdminService"));
const aiTranslateSvc = __importStar(require("../services/aiTranslateService"));
const homeContent = __importStar(require("../services/homeContentService"));
const loginSchema = zod_1.z.object({ email: zod_1.z.string().min(1), password: zod_1.z.string().min(1) });
const login = async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('กรุณากรอกอีเมลและรหัสผ่าน');
    const result = await adminAuth.login(parsed.data.email, parsed.data.password, { ip: req.ip, userAgent: req.header('user-agent') });
    if (!result)
        throw new response_1.AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    return (0, response_1.ok)(res, result);
};
exports.login = login;
const me = async (req, res) => (0, response_1.ok)(res, req.admin);
exports.me = me;
/** นิทรรศการทั้งหมด (รวมที่ซ่อนอยู่) พร้อมสถิติ — แสดงชื่อภาษาไทยตามข้อมูลหลัก */
const listExhibitions = async (_req, res) => {
    const rows = await (0, db_1.db)('exhibitions')
        .select('id', 'slug', 'title', 'description', 'is_published', 'created_at', 'updated_at')
        .orderBy('created_at');
    const stats = await (0, db_1.db)('rooms as r')
        .leftJoin('exhibits as e', 'e.room_id', 'r.id')
        .groupBy('r.exhibition_id')
        .select('r.exhibition_id')
        .countDistinct('r.id as room_count')
        .countDistinct('e.id as exhibit_count')
        .countDistinct('r.floor_level as floor_count');
    const statsMap = new Map(stats.map((s) => [s.exhibition_id, s]));
    return (0, response_1.ok)(res, rows.map((ex) => {
        const s = statsMap.get(ex.id);
        return {
            ...ex,
            is_published: Boolean(ex.is_published),
            room_count: Number(s?.room_count ?? 0),
            exhibit_count: Number(s?.exhibit_count ?? 0),
            floor_count: Number(s?.floor_count ?? 0),
        };
    }));
};
exports.listExhibitions = listExhibitions;
const publishSchema = zod_1.z.object({ is_published: zod_1.z.boolean() });
/** เปิด/ปิดการแสดงนิทรรศการบนหน้าเว็บ */
const setPublished = async (req, res) => {
    const parsed = publishSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง');
    const updated = await (0, db_1.db)('exhibitions')
        .where({ id: req.params.id })
        .update({ is_published: parsed.data.is_published, updated_at: db_1.db.fn.now() });
    if (!updated)
        throw (0, response_1.NotFound)('Exhibition');
    await (0, cacheMiddleware_1.invalidateExhibitionCache)();
    const row = await (0, db_1.db)('exhibitions').where({ id: req.params.id }).first('id', 'slug', 'is_published', 'updated_at');
    return (0, response_1.ok)(res, { ...row, is_published: Boolean(row.is_published) });
};
exports.setPublished = setPublished;
// ---------- ตั้งค่า AI ----------
const aiSettingsSchema = zod_1.z.object({
    enabled: zod_1.z.boolean().optional(),
    apiUrl: zod_1.z.string().max(500).optional(),
    apiKey: zod_1.z.string().max(500).optional(),
    model: zod_1.z.string().max(200).optional(),
    timeoutMs: zod_1.z.number().int().min(3000).max(120000).optional(),
    temperature: zod_1.z.number().min(0).max(2).optional(),
    maxTokens: zod_1.z.number().int().min(64).max(4096).optional(),
    strictMode: zod_1.z.boolean().optional(),
    webEnabled: zod_1.z.boolean().optional(),
    webProvider: zod_1.z.enum(['wikipedia', 'brave', 'tavily']).optional(),
    webApiKey: zod_1.z.string().max(500).optional(),
    webScopeTerms: zod_1.z.string().max(4000).optional(),
    webMaxResults: zod_1.z.number().int().min(1).max(5).optional(),
    extraInstructions: zod_1.z.string().max(4000).optional(),
    refusal: zod_1.z
        .object({ th: zod_1.z.string().max(1000), en: zod_1.z.string().max(1000), zh: zod_1.z.string().max(1000) })
        .partial()
        .optional(),
});
const getAiSettings = async (_req, res) => (0, response_1.ok)(res, settings.toPublic(await settings.getAiSettings()));
exports.getAiSettings = getAiSettings;
const updateAiSettings = async (req, res) => {
    const parsed = aiSettingsSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลการตั้งค่าไม่ถูกต้อง', parsed.error.flatten());
    if (parsed.data.apiUrl && !/^https:\/\//i.test(parsed.data.apiUrl.trim())) {
        throw (0, response_1.BadRequest)('API URL ต้องขึ้นต้นด้วย https://');
    }
    const updated = await settings.updateAiSettings(parsed.data);
    return (0, response_1.ok)(res, settings.toPublic(updated));
};
exports.updateAiSettings = updateAiSettings;
const testSchema = zod_1.z.object({
    apiUrl: zod_1.z.string().max(500).optional(),
    apiKey: zod_1.z.string().max(500).optional(),
    model: zod_1.z.string().max(200).optional(),
});
const testAi = async (req, res) => {
    const parsed = testSchema.safeParse(req.body ?? {});
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง');
    return (0, response_1.ok)(res, await (0, byteplusService_1.testAiConnection)(parsed.data));
};
exports.testAi = testAi;
/** ดึงรายชื่อโมเดลจาก API (ใช้ URL/Key ในฟอร์มที่ยังไม่บันทึกได้) */
const listModels = async (req, res) => {
    const parsed = testSchema.safeParse(req.body ?? {});
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง');
    return (0, response_1.ok)(res, await (0, byteplusService_1.listAiModels)(parsed.data));
};
exports.listModels = listModels;
// ---------- แหล่งความรู้ของ AI (ลิงก์ / ไฟล์ / โฟลเดอร์) ----------
const toSource = (r) => ({ ...r, is_active: Boolean(r.is_active) });
/** แปลงข้อผิดพลาดจากการอ่านเนื้อหาเป็น 400 พร้อมข้อความภาษาไทย */
async function guard(run) {
    try {
        return await run();
    }
    catch (err) {
        if (err instanceof ingest.IngestError)
            throw (0, response_1.BadRequest)(err.message);
        const msg = err.message ?? '';
        if (/pdf|Invalid|zip|corrupt|end of central directory/i.test(msg)) {
            throw (0, response_1.BadRequest)(`อ่านไฟล์ไม่ได้ — ไฟล์อาจเสียหายหรือมีรหัสผ่าน (${msg.slice(0, 120)})`);
        }
        throw err;
    }
}
const exhibitionIdSchema = zod_1.z.string().uuid().nullable().optional();
const listSources = async (_req, res) => {
    const rows = await (0, db_1.db)('knowledge_sources').orderBy('created_at', 'desc');
    return (0, response_1.ok)(res, { sources: rows.map(toSource), folder: ingest.SOURCES_DIR, extensions: ingest.SUPPORTED_EXTENSIONS });
};
exports.listSources = listSources;
const addUrlSchema = zod_1.z.object({
    url: zod_1.z.string().url().max(1024),
    title: zod_1.z.string().max(255).optional(),
    exhibition_id: exhibitionIdSchema,
});
const addSourceUrl = async (req, res) => {
    const parsed = addUrlSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ลิงก์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย http:// หรือ https://)');
    const row = await guard(() => ingest.ingestUrl(parsed.data.url, { title: parsed.data.title, exhibitionId: parsed.data.exhibition_id ?? null }));
    return (0, response_1.ok)(res, toSource(row), undefined, 201);
};
exports.addSourceUrl = addSourceUrl;
/** อัปโหลดไฟล์แบบ raw body: ชื่อไฟล์อยู่ใน header X-File-Name (encodeURIComponent) */
const uploadSource = async (req, res) => {
    const name = decodeURIComponent(String(req.header('x-file-name') ?? ''))
        .replace(/[\\/]/g, '_')
        .trim();
    if (!name)
        throw (0, response_1.BadRequest)('ไม่พบชื่อไฟล์');
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
    if (!ingest.SUPPORTED_EXTENSIONS.includes(ext)) {
        throw (0, response_1.BadRequest)(`ยังไม่รองรับไฟล์ ${ext || '(ไม่มีนามสกุล)'} — รองรับ ${ingest.SUPPORTED_EXTENSIONS.join(' ')}`);
    }
    const body = req.body;
    if (!Buffer.isBuffer(body) || !body.length)
        throw (0, response_1.BadRequest)('ไฟล์ว่างเปล่า');
    const exhibitionId = req.header('x-exhibition-id') || null;
    if (exhibitionId && !zod_1.z.string().uuid().safeParse(exhibitionId).success)
        throw (0, response_1.BadRequest)('นิทรรศการไม่ถูกต้อง');
    const row = await guard(() => ingest.ingestFile(body, name, { exhibitionId }));
    return (0, response_1.ok)(res, toSource(row), undefined, 201);
};
exports.uploadSource = uploadSource;
const refreshSource = async (req, res) => {
    const src = await (0, db_1.db)('knowledge_sources').where({ id: req.params.id }).first();
    if (!src)
        throw (0, response_1.NotFound)('Source');
    if (src.kind === 'url') {
        try {
            const row = await ingest.ingestUrl(src.origin, { id: src.id, title: src.title, exhibitionId: src.exhibition_id });
            return (0, response_1.ok)(res, toSource(row));
        }
        catch (err) {
            if (!(err instanceof ingest.IngestError))
                throw err;
            await ingest.markSourceError({ id: src.id, kind: 'url', origin: src.origin, title: src.title, message: err.message });
            throw (0, response_1.BadRequest)(err.message);
        }
    }
    if (src.kind === 'folder')
        return (0, response_1.ok)(res, await ingest.scanFolder());
    throw (0, response_1.BadRequest)('ไฟล์ที่อัปโหลดอ่านใหม่ไม่ได้ — ให้อัปโหลดไฟล์ฉบับใหม่แทน');
};
exports.refreshSource = refreshSource;
const updateSourceSchema = zod_1.z.object({
    title: zod_1.z.string().min(1).max(255).optional(),
    is_active: zod_1.z.boolean().optional(),
    exhibition_id: exhibitionIdSchema,
});
const updateSource = async (req, res) => {
    const parsed = updateSourceSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง');
    const patch = { updated_at: new Date() };
    if (parsed.data.title !== undefined)
        patch.title = parsed.data.title;
    if (parsed.data.is_active !== undefined)
        patch.is_active = parsed.data.is_active;
    if (parsed.data.exhibition_id !== undefined)
        patch.exhibition_id = parsed.data.exhibition_id;
    const n = await (0, db_1.db)('knowledge_sources').where({ id: req.params.id }).update(patch);
    if (!n)
        throw (0, response_1.NotFound)('Source');
    if (parsed.data.exhibition_id !== undefined) {
        await (0, db_1.db)('knowledge_chunks').where({ source_id: req.params.id }).update({ exhibition_id: parsed.data.exhibition_id });
    }
    return (0, response_1.ok)(res, toSource(await (0, db_1.db)('knowledge_sources').where({ id: req.params.id }).first()));
};
exports.updateSource = updateSource;
const deleteSource = async (req, res) => {
    const src = await (0, db_1.db)('knowledge_sources').where({ id: req.params.id }).first();
    if (!src)
        throw (0, response_1.NotFound)('Source');
    if (src.kind === 'folder') {
        throw (0, response_1.BadRequest)('ไฟล์นี้มาจากโฟลเดอร์บนเซิร์ฟเวอร์ — ให้ลบไฟล์ออกจากโฟลเดอร์ knowledge-sources แล้วกด "สแกนโฟลเดอร์" (หรือปิดการใช้งานแทน)');
    }
    await (0, db_1.db)('knowledge_sources').where({ id: src.id }).del();
    return (0, response_1.ok)(res, { id: src.id, deleted: true });
};
exports.deleteSource = deleteSource;
const previewSource = async (req, res) => {
    const chunks = await (0, db_1.db)('knowledge_chunks')
        .where({ source_id: req.params.id })
        .orderBy('position')
        .limit(3)
        .select('position', 'content');
    return (0, response_1.ok)(res, chunks);
};
exports.previewSource = previewSource;
const scanSourcesFolder = async (_req, res) => (0, response_1.ok)(res, await ingest.scanFolder());
exports.scanSourcesFolder = scanSourcesFolder;
const searchSchema = zod_1.z.object({ q: zod_1.z.string().min(1).max(500), exhibition_id: zod_1.z.string().uuid().optional() });
/** ทดลองค้น — ให้แอดมินเห็นว่าคำถามแบบนี้ AI จะได้ข้อมูลส่วนไหนไปใช้ตอบ */
const searchSources = async (req, res) => {
    const parsed = searchSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('กรุณาพิมพ์คำถาม');
    const rows = await (0, knowledgeService_1.searchSourceChunks)(parsed.data.q, parsed.data.exhibition_id, 5);
    return (0, response_1.ok)(res, rows);
};
exports.searchSources = searchSources;
const webTestSchema = zod_1.z.object({
    query: zod_1.z.string().min(1).max(500),
    provider: zod_1.z.enum(['wikipedia', 'brave', 'tavily']).optional(),
    apiKey: zod_1.z.string().max(500).optional(),
    scopeTerms: zod_1.z.string().max(4000).optional(),
});
/** ทดลองค้นเว็บตามการตั้งค่า (ใช้ค่าในฟอร์มที่ยังไม่บันทึกได้) — บอกว่าคำถามอยู่ในขอบเขตหรือไม่ และผลที่ได้ */
const testWebSearch = async (req, res) => {
    const parsed = webTestSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('กรุณาพิมพ์คำถามทดลอง');
    const current = await settings.getAiSettings();
    const merged = {
        ...current,
        webProvider: parsed.data.provider ?? current.webProvider,
        webApiKey: parsed.data.apiKey || current.webApiKey,
        webScopeTerms: parsed.data.scopeTerms ?? current.webScopeTerms,
    };
    return (0, response_1.ok)(res, await webSearch.searchWebDetailed(parsed.data.query, 'th', merged));
};
exports.testWebSearch = testWebSearch;
// ---------- นับผู้เข้าชม (Count Visitor) ----------
const dayRe = /^\d{4}-\d{2}-\d{2}$/;
const visitsSummary = async (req, res) => {
    const days = Number(req.query.days) || 30;
    return (0, response_1.ok)(res, await visits.adminSummary(days));
};
exports.visitsSummary = visitsSummary;
const adjustSchema = zod_1.z.object({
    mode: zod_1.z.enum(['set_total', 'add']),
    value: zod_1.z.number().int().min(-1_000_000_000).max(1_000_000_000),
    note: zod_1.z.string().max(255).optional(),
});
/** ปรับยอดผู้เข้าชมรวมที่แสดง — set_total = ตั้งเป็นค่าที่ต้องการ, add = บวก/ลบจากยอดปัจจุบัน */
const visitsAdjust = async (req, res) => {
    const parsed = adjustSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ตัวเลขไม่ถูกต้อง');
    if (parsed.data.mode === 'set_total' && parsed.data.value < 0)
        throw (0, response_1.BadRequest)('ยอดรวมต้องไม่ติดลบ');
    return (0, response_1.ok)(res, await visits.adjustTotal(parsed.data.mode, parsed.data.value, req.admin.email, parsed.data.note));
};
exports.visitsAdjust = visitsAdjust;
const daySchema = zod_1.z.object({
    visitors: zod_1.z.number().int().min(0).max(100_000_000).optional(),
    page_views: zod_1.z.number().int().min(0).max(1_000_000_000).optional(),
    note: zod_1.z.string().max(255).optional(),
});
const visitsSetDay = async (req, res) => {
    const day = String(req.params.day);
    if (!dayRe.test(day) || Number.isNaN(Date.parse(day)))
        throw (0, response_1.BadRequest)('วันที่ไม่ถูกต้อง');
    if (day > visits.bangkokDay())
        throw (0, response_1.BadRequest)('แก้ไขวันที่ยังมาไม่ถึงไม่ได้');
    const parsed = daySchema.safeParse(req.body);
    if (!parsed.success || (parsed.data.visitors === undefined && parsed.data.page_views === undefined)) {
        throw (0, response_1.BadRequest)('ตัวเลขไม่ถูกต้อง');
    }
    const { note, ...patch } = parsed.data;
    return (0, response_1.ok)(res, await visits.setDay(day, patch, req.admin.email, note));
};
exports.visitsSetDay = visitsSetDay;
const visitsSettings = async (req, res) => {
    const parsed = zod_1.z.object({ show_public: zod_1.z.boolean() }).safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง');
    await visits.setShowPublic(parsed.data.show_public);
    visits.clearPublicCache();
    return (0, response_1.ok)(res, { show_public: parsed.data.show_public });
};
exports.visitsSettings = visitsSettings;
const visitsReset = async (req, res) => {
    if (req.body?.confirm !== 'RESET')
        throw (0, response_1.BadRequest)('ต้องยืนยันการล้างสถิติ');
    await visits.resetAll(req.admin.email);
    return (0, response_1.ok)(res, { reset: true });
};
exports.visitsReset = visitsReset;
// ---------- จัดวางภาพ / ชิ้นงาน ----------
const getLayout = async (req, res) => {
    if (!zod_1.z.string().uuid().safeParse(req.params.id).success)
        throw (0, response_1.BadRequest)('นิทรรศการไม่ถูกต้อง');
    return (0, response_1.ok)(res, await layout.getLayout(req.params.id));
};
exports.getLayout = getLayout;
const createExhibit = async (req, res) => {
    const parsed = layout.exhibitInputSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
    const id = await layout.saveExhibit(parsed.data);
    (0, cacheMiddleware_1.invalidateExhibitionCache)();
    return (0, response_1.ok)(res, { id }, undefined, 201);
};
exports.createExhibit = createExhibit;
const updateExhibit = async (req, res) => {
    const parsed = layout.exhibitInputSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
    const id = await layout.saveExhibit(parsed.data, req.params.id);
    (0, cacheMiddleware_1.invalidateExhibitionCache)();
    return (0, response_1.ok)(res, { id });
};
exports.updateExhibit = updateExhibit;
const removeExhibit = async (req, res) => {
    await layout.deleteExhibit(req.params.id);
    (0, cacheMiddleware_1.invalidateExhibitionCache)();
    return (0, response_1.ok)(res, { id: req.params.id });
};
exports.removeExhibit = removeExhibit;
const uploadImage = async (req, res) => {
    return (0, response_1.ok)(res, { url: layout.saveImage(req.body) }, undefined, 201);
};
exports.uploadImage = uploadImage;
// ---------- ห้องจัดแสดง / ประตู ----------
const createRoom = async (req, res) => {
    const parsed = roomsAdmin.createRoomSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
    const id = await roomsAdmin.createRoom(parsed.data);
    (0, cacheMiddleware_1.invalidateExhibitionCache)();
    return (0, response_1.ok)(res, { id }, undefined, 201);
};
exports.createRoom = createRoom;
const updateRoom = async (req, res) => {
    const parsed = roomsAdmin.updateRoomSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
    await roomsAdmin.updateRoom(req.params.id, parsed.data);
    (0, cacheMiddleware_1.invalidateExhibitionCache)();
    return (0, response_1.ok)(res, { id: req.params.id });
};
exports.updateRoom = updateRoom;
const removeRoom = async (req, res) => {
    await roomsAdmin.deleteRoom(req.params.id);
    (0, cacheMiddleware_1.invalidateExhibitionCache)();
    return (0, response_1.ok)(res, { id: req.params.id });
};
exports.removeRoom = removeRoom;
// ---------- แปลภาษาด้วย AI ----------
const aiTranslate = async (req, res) => {
    const parsed = aiTranslateSvc.translateSchema.safeParse(req.body);
    if (!parsed.success)
        throw (0, response_1.BadRequest)(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
    return (0, response_1.ok)(res, await aiTranslateSvc.translateTexts(parsed.data));
};
exports.aiTranslate = aiTranslate;
// ---------- เนื้อหาหน้าแรก (พระราชประวัติ สมเด็จพระนางเจ้ารำไพพรรณี) ----------
const getHomeHistory = async (_req, res) => (0, response_1.ok)(res, await homeContent.getHomeHistory());
exports.getHomeHistory = getHomeHistory;
const saveHomeHistory = async (req, res) => {
    if (req.body && req.body.reset === true) {
        await homeContent.saveHomeHistory(null);
        return (0, response_1.ok)(res, await homeContent.getHomeHistory());
    }
    const parsed = homeContent.homeHistorySchema.safeParse(req.body?.content);
    if (!parsed.success)
        throw (0, response_1.BadRequest)(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
    await homeContent.saveHomeHistory(parsed.data);
    return (0, response_1.ok)(res, await homeContent.getHomeHistory());
};
exports.saveHomeHistory = saveHomeHistory;
//# sourceMappingURL=adminController.js.map