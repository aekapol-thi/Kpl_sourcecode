import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../config/db';
import { AppError, BadRequest, NotFound, ok } from '../utils/response';
import * as adminAuth from '../services/adminAuthService';
import { invalidateExhibitionCache } from '../middleware/cacheMiddleware';
import * as settings from '../services/settingsService';
import * as visits from '../services/visitService';
import * as webSearch from '../services/webSearchService';
import { listAiModels, testAiConnection } from '../services/byteplusService';
import * as ingest from '../services/sourceIngestService';
import { searchSourceChunks } from '../services/knowledgeService';
import * as layout from '../services/layoutService';
import * as roomsAdmin from '../services/roomAdminService';
import * as aiTranslateSvc from '../services/aiTranslateService';
import * as homeContent from '../services/homeContentService';

const loginSchema = z.object({ email: z.string().min(1), password: z.string().min(1) });

export const login = async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('กรุณากรอกอีเมลและรหัสผ่าน');
  const result = await adminAuth.login(parsed.data.email, parsed.data.password);
  if (!result) throw new AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  return ok(res, result);
};

export const me = async (req: Request, res: Response) => ok(res, req.admin);

/** นิทรรศการทั้งหมด (รวมที่ซ่อนอยู่) พร้อมสถิติ — แสดงชื่อภาษาไทยตามข้อมูลหลัก */
export const listExhibitions = async (_req: Request, res: Response) => {
  const rows = await db('exhibitions')
    .select('id', 'slug', 'title', 'description', 'is_published', 'created_at', 'updated_at')
    .orderBy('created_at');

  const stats = await db('rooms as r')
    .leftJoin('exhibits as e', 'e.room_id', 'r.id')
    .groupBy('r.exhibition_id')
    .select('r.exhibition_id')
    .countDistinct('r.id as room_count')
    .countDistinct('e.id as exhibit_count')
    .countDistinct('r.floor_level as floor_count');
  const statsMap = new Map(stats.map((s) => [s.exhibition_id, s]));

  return ok(
    res,
    rows.map((ex) => {
      const s = statsMap.get(ex.id);
      return {
        ...ex,
        is_published: Boolean(ex.is_published),
        room_count: Number(s?.room_count ?? 0),
        exhibit_count: Number(s?.exhibit_count ?? 0),
        floor_count: Number(s?.floor_count ?? 0),
      };
    })
  );
};

const publishSchema = z.object({ is_published: z.boolean() });

/** เปิด/ปิดการแสดงนิทรรศการบนหน้าเว็บ */
export const setPublished = async (req: Request, res: Response) => {
  const parsed = publishSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลไม่ถูกต้อง');

  const updated = await db('exhibitions')
    .where({ id: req.params.id })
    .update({ is_published: parsed.data.is_published, updated_at: db.fn.now() });
  if (!updated) throw NotFound('Exhibition');

  await invalidateExhibitionCache();
  const row = await db('exhibitions').where({ id: req.params.id }).first('id', 'slug', 'is_published', 'updated_at');
  return ok(res, { ...row, is_published: Boolean(row.is_published) });
};

// ---------- ตั้งค่า AI ----------
const aiSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  apiUrl: z.string().max(500).optional(),
  apiKey: z.string().max(500).optional(),
  model: z.string().max(200).optional(),
  timeoutMs: z.number().int().min(3000).max(120000).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(64).max(4096).optional(),
  strictMode: z.boolean().optional(),
  webEnabled: z.boolean().optional(),
  webProvider: z.enum(['wikipedia', 'brave', 'tavily']).optional(),
  webApiKey: z.string().max(500).optional(),
  webScopeTerms: z.string().max(4000).optional(),
  webMaxResults: z.number().int().min(1).max(5).optional(),
  extraInstructions: z.string().max(4000).optional(),
  refusal: z
    .object({ th: z.string().max(1000), en: z.string().max(1000), zh: z.string().max(1000) })
    .partial()
    .optional(),
});

export const getAiSettings = async (_req: Request, res: Response) =>
  ok(res, settings.toPublic(await settings.getAiSettings()));

export const updateAiSettings = async (req: Request, res: Response) => {
  const parsed = aiSettingsSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลการตั้งค่าไม่ถูกต้อง', parsed.error.flatten());
  if (parsed.data.apiUrl && !/^https:\/\//i.test(parsed.data.apiUrl.trim())) {
    throw BadRequest('API URL ต้องขึ้นต้นด้วย https://');
  }
  const updated = await settings.updateAiSettings(parsed.data);
  return ok(res, settings.toPublic(updated));
};

const testSchema = z.object({
  apiUrl: z.string().max(500).optional(),
  apiKey: z.string().max(500).optional(),
  model: z.string().max(200).optional(),
});

export const testAi = async (req: Request, res: Response) => {
  const parsed = testSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw BadRequest('ข้อมูลไม่ถูกต้อง');
  return ok(res, await testAiConnection(parsed.data));
};

/** ดึงรายชื่อโมเดลจาก API (ใช้ URL/Key ในฟอร์มที่ยังไม่บันทึกได้) */
export const listModels = async (req: Request, res: Response) => {
  const parsed = testSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw BadRequest('ข้อมูลไม่ถูกต้อง');
  return ok(res, await listAiModels(parsed.data));
};

// ---------- แหล่งความรู้ของ AI (ลิงก์ / ไฟล์ / โฟลเดอร์) ----------
const toSource = (r: ingest.SourceRow) => ({ ...r, is_active: Boolean(r.is_active) });

/** แปลงข้อผิดพลาดจากการอ่านเนื้อหาเป็น 400 พร้อมข้อความภาษาไทย */
async function guard<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ingest.IngestError) throw BadRequest(err.message);
    const msg = (err as Error).message ?? '';
    if (/pdf|Invalid|zip|corrupt|end of central directory/i.test(msg)) {
      throw BadRequest(`อ่านไฟล์ไม่ได้ — ไฟล์อาจเสียหายหรือมีรหัสผ่าน (${msg.slice(0, 120)})`);
    }
    throw err;
  }
}

const exhibitionIdSchema = z.string().uuid().nullable().optional();

export const listSources = async (_req: Request, res: Response) => {
  const rows: ingest.SourceRow[] = await db('knowledge_sources').orderBy('created_at', 'desc');
  return ok(res, { sources: rows.map(toSource), folder: ingest.SOURCES_DIR, extensions: ingest.SUPPORTED_EXTENSIONS });
};

const addUrlSchema = z.object({
  url: z.string().url().max(1024),
  title: z.string().max(255).optional(),
  exhibition_id: exhibitionIdSchema,
});

export const addSourceUrl = async (req: Request, res: Response) => {
  const parsed = addUrlSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ลิงก์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย http:// หรือ https://)');
  const row = await guard(() =>
    ingest.ingestUrl(parsed.data.url, { title: parsed.data.title, exhibitionId: parsed.data.exhibition_id ?? null })
  );
  return ok(res, toSource(row), undefined, 201);
};

/** อัปโหลดไฟล์แบบ raw body: ชื่อไฟล์อยู่ใน header X-File-Name (encodeURIComponent) */
export const uploadSource = async (req: Request, res: Response) => {
  const name = decodeURIComponent(String(req.header('x-file-name') ?? ''))
    .replace(/[\\/]/g, '_')
    .trim();
  if (!name) throw BadRequest('ไม่พบชื่อไฟล์');
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
  if (!ingest.SUPPORTED_EXTENSIONS.includes(ext)) {
    throw BadRequest(`ยังไม่รองรับไฟล์ ${ext || '(ไม่มีนามสกุล)'} — รองรับ ${ingest.SUPPORTED_EXTENSIONS.join(' ')}`);
  }
  const body = req.body as Buffer;
  if (!Buffer.isBuffer(body) || !body.length) throw BadRequest('ไฟล์ว่างเปล่า');
  const exhibitionId = req.header('x-exhibition-id') || null;
  if (exhibitionId && !z.string().uuid().safeParse(exhibitionId).success) throw BadRequest('นิทรรศการไม่ถูกต้อง');
  const row = await guard(() => ingest.ingestFile(body, name, { exhibitionId }));
  return ok(res, toSource(row), undefined, 201);
};

export const refreshSource = async (req: Request, res: Response) => {
  const src: ingest.SourceRow | undefined = await db('knowledge_sources').where({ id: req.params.id }).first();
  if (!src) throw NotFound('Source');
  if (src.kind === 'url') {
    try {
      const row = await ingest.ingestUrl(src.origin, { id: src.id, title: src.title, exhibitionId: src.exhibition_id });
      return ok(res, toSource(row));
    } catch (err) {
      if (!(err instanceof ingest.IngestError)) throw err;
      await ingest.markSourceError({ id: src.id, kind: 'url', origin: src.origin, title: src.title, message: err.message });
      throw BadRequest(err.message);
    }
  }
  if (src.kind === 'folder') return ok(res, await ingest.scanFolder());
  throw BadRequest('ไฟล์ที่อัปโหลดอ่านใหม่ไม่ได้ — ให้อัปโหลดไฟล์ฉบับใหม่แทน');
};

const updateSourceSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  is_active: z.boolean().optional(),
  exhibition_id: exhibitionIdSchema,
});

export const updateSource = async (req: Request, res: Response) => {
  const parsed = updateSourceSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลไม่ถูกต้อง');
  const patch: Record<string, unknown> = { updated_at: new Date() };
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.is_active !== undefined) patch.is_active = parsed.data.is_active;
  if (parsed.data.exhibition_id !== undefined) patch.exhibition_id = parsed.data.exhibition_id;
  const n = await db('knowledge_sources').where({ id: req.params.id }).update(patch);
  if (!n) throw NotFound('Source');
  if (parsed.data.exhibition_id !== undefined) {
    await db('knowledge_chunks').where({ source_id: req.params.id }).update({ exhibition_id: parsed.data.exhibition_id });
  }
  return ok(res, toSource(await db('knowledge_sources').where({ id: req.params.id }).first()));
};

export const deleteSource = async (req: Request, res: Response) => {
  const src: ingest.SourceRow | undefined = await db('knowledge_sources').where({ id: req.params.id }).first();
  if (!src) throw NotFound('Source');
  if (src.kind === 'folder') {
    throw BadRequest(
      'ไฟล์นี้มาจากโฟลเดอร์บนเซิร์ฟเวอร์ — ให้ลบไฟล์ออกจากโฟลเดอร์ knowledge-sources แล้วกด "สแกนโฟลเดอร์" (หรือปิดการใช้งานแทน)'
    );
  }
  await db('knowledge_sources').where({ id: src.id }).del();
  return ok(res, { id: src.id, deleted: true });
};

export const previewSource = async (req: Request, res: Response) => {
  const chunks = await db('knowledge_chunks')
    .where({ source_id: req.params.id })
    .orderBy('position')
    .limit(3)
    .select('position', 'content');
  return ok(res, chunks);
};

export const scanSourcesFolder = async (_req: Request, res: Response) => ok(res, await ingest.scanFolder());

const searchSchema = z.object({ q: z.string().min(1).max(500), exhibition_id: z.string().uuid().optional() });

/** ทดลองค้น — ให้แอดมินเห็นว่าคำถามแบบนี้ AI จะได้ข้อมูลส่วนไหนไปใช้ตอบ */
export const searchSources = async (req: Request, res: Response) => {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('กรุณาพิมพ์คำถาม');
  const rows = await searchSourceChunks(parsed.data.q, parsed.data.exhibition_id, 5);
  return ok(res, rows);
};

const webTestSchema = z.object({
  query: z.string().min(1).max(500),
  provider: z.enum(['wikipedia', 'brave', 'tavily']).optional(),
  apiKey: z.string().max(500).optional(),
  scopeTerms: z.string().max(4000).optional(),
});

/** ทดลองค้นเว็บตามการตั้งค่า (ใช้ค่าในฟอร์มที่ยังไม่บันทึกได้) — บอกว่าคำถามอยู่ในขอบเขตหรือไม่ และผลที่ได้ */
export const testWebSearch = async (req: Request, res: Response) => {
  const parsed = webTestSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('กรุณาพิมพ์คำถามทดลอง');
  const current = await settings.getAiSettings();
  const merged = {
    ...current,
    webProvider: parsed.data.provider ?? current.webProvider,
    webApiKey: parsed.data.apiKey || current.webApiKey,
    webScopeTerms: parsed.data.scopeTerms ?? current.webScopeTerms,
  };
  return ok(res, await webSearch.searchWebDetailed(parsed.data.query, 'th', merged));
};


// ---------- นับผู้เข้าชม (Count Visitor) ----------
const dayRe = /^\d{4}-\d{2}-\d{2}$/;

export const visitsSummary = async (req: Request, res: Response) => {
  const days = Number(req.query.days) || 30;
  return ok(res, await visits.adminSummary(days));
};

const adjustSchema = z.object({
  mode: z.enum(['set_total', 'add']),
  value: z.number().int().min(-1_000_000_000).max(1_000_000_000),
  note: z.string().max(255).optional(),
});

/** ปรับยอดผู้เข้าชมรวมที่แสดง — set_total = ตั้งเป็นค่าที่ต้องการ, add = บวก/ลบจากยอดปัจจุบัน */
export const visitsAdjust = async (req: Request, res: Response) => {
  const parsed = adjustSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('ตัวเลขไม่ถูกต้อง');
  if (parsed.data.mode === 'set_total' && parsed.data.value < 0) throw BadRequest('ยอดรวมต้องไม่ติดลบ');
  return ok(res, await visits.adjustTotal(parsed.data.mode, parsed.data.value, req.admin!.email, parsed.data.note));
};

const daySchema = z.object({
  visitors: z.number().int().min(0).max(100_000_000).optional(),
  page_views: z.number().int().min(0).max(1_000_000_000).optional(),
  note: z.string().max(255).optional(),
});

export const visitsSetDay = async (req: Request, res: Response) => {
  const day = String(req.params.day);
  if (!dayRe.test(day) || Number.isNaN(Date.parse(day))) throw BadRequest('วันที่ไม่ถูกต้อง');
  if (day > visits.bangkokDay()) throw BadRequest('แก้ไขวันที่ยังมาไม่ถึงไม่ได้');
  const parsed = daySchema.safeParse(req.body);
  if (!parsed.success || (parsed.data.visitors === undefined && parsed.data.page_views === undefined)) {
    throw BadRequest('ตัวเลขไม่ถูกต้อง');
  }
  const { note, ...patch } = parsed.data;
  return ok(res, await visits.setDay(day, patch, req.admin!.email, note));
};

export const visitsSettings = async (req: Request, res: Response) => {
  const parsed = z.object({ show_public: z.boolean() }).safeParse(req.body);
  if (!parsed.success) throw BadRequest('ข้อมูลไม่ถูกต้อง');
  await visits.setShowPublic(parsed.data.show_public);
  visits.clearPublicCache();
  return ok(res, { show_public: parsed.data.show_public });
};

export const visitsReset = async (req: Request, res: Response) => {
  if (req.body?.confirm !== 'RESET') throw BadRequest('ต้องยืนยันการล้างสถิติ');
  await visits.resetAll(req.admin!.email);
  return ok(res, { reset: true });
};

// ---------- จัดวางภาพ / ชิ้นงาน ----------
export const getLayout = async (req: Request, res: Response) => {
  if (!z.string().uuid().safeParse(req.params.id).success) throw BadRequest('นิทรรศการไม่ถูกต้อง');
  return ok(res, await layout.getLayout(req.params.id));
};

export const createExhibit = async (req: Request, res: Response) => {
  const parsed = layout.exhibitInputSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
  const id = await layout.saveExhibit(parsed.data);
  invalidateExhibitionCache();
  return ok(res, { id }, undefined, 201);
};

export const updateExhibit = async (req: Request, res: Response) => {
  const parsed = layout.exhibitInputSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
  const id = await layout.saveExhibit(parsed.data, req.params.id);
  invalidateExhibitionCache();
  return ok(res, { id });
};

export const removeExhibit = async (req: Request, res: Response) => {
  await layout.deleteExhibit(req.params.id);
  invalidateExhibitionCache();
  return ok(res, { id: req.params.id });
};

export const uploadImage = async (req: Request, res: Response) => {
  return ok(res, { url: layout.saveImage(req.body as Buffer) }, undefined, 201);
};

// ---------- ห้องจัดแสดง / ประตู ----------
export const createRoom = async (req: Request, res: Response) => {
  const parsed = roomsAdmin.createRoomSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
  const id = await roomsAdmin.createRoom(parsed.data);
  invalidateExhibitionCache();
  return ok(res, { id }, undefined, 201);
};

export const updateRoom = async (req: Request, res: Response) => {
  const parsed = roomsAdmin.updateRoomSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
  await roomsAdmin.updateRoom(req.params.id, parsed.data);
  invalidateExhibitionCache();
  return ok(res, { id: req.params.id });
};

export const removeRoom = async (req: Request, res: Response) => {
  await roomsAdmin.deleteRoom(req.params.id);
  invalidateExhibitionCache();
  return ok(res, { id: req.params.id });
};

// ---------- แปลภาษาด้วย AI ----------
export const aiTranslate = async (req: Request, res: Response) => {
  const parsed = aiTranslateSvc.translateSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
  return ok(res, await aiTranslateSvc.translateTexts(parsed.data));
};

// ---------- เนื้อหาหน้าแรก (ประวัติศาลากลางหลังเก่า) ----------
export const getHomeHistory = async (_req: Request, res: Response) => ok(res, await homeContent.getHomeHistory());

export const saveHomeHistory = async (req: Request, res: Response) => {
  if (req.body && req.body.reset === true) {
    await homeContent.saveHomeHistory(null);
    return ok(res, await homeContent.getHomeHistory());
  }
  const parsed = homeContent.homeHistorySchema.safeParse(req.body?.content);
  if (!parsed.success) throw BadRequest(parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง');
  await homeContent.saveHomeHistory(parsed.data);
  return ok(res, await homeContent.getHomeHistory());
};
