import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { db } from '../config/db';
import { AppError, BadRequest, NotFound } from '../utils/response';
import { loadDoors, loadWindows, parseJson } from './roomAdminService';

/**
 * จัดการชิ้นงาน/ตำแหน่งภาพบนผนังจาก Admin Portal
 * ภาพที่อัปโหลดเก็บใน public/uploads/exhibits/ (ไม่ถูกลบเมื่อแตกไฟล์อัปเดต เพราะซิปไม่มีโฟลเดอร์นี้)
 */

const LANGS = ['th', 'en', 'zh'] as const;
const CATEGORIES = ['art', 'artifact', 'history', 'document', 'photo', 'multimedia', 'other'] as const;
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'exhibits');
export const UPLOAD_URL = '/uploads/exhibits';
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const l3 = z.object({ th: z.string().max(5000), en: z.string().max(5000).default(''), zh: z.string().max(5000).default('') });

export const exhibitInputSchema = z.object({
  room_id: z.string().uuid().optional(),
  title: l3.refine((v) => v.th.trim().length > 0, 'กรุณากรอกชื่อภาษาไทย'),
  description: l3,
  category: z.enum(CATEGORIES).default('history'),
  image_urls: z
    .array(z.string().max(512).regex(/^(\/|https?:\/\/)/, 'ที่อยู่ภาพไม่ถูกต้อง'))
    .min(1, 'ต้องมีภาพอย่างน้อย 1 ภาพ')
    .max(8),
  video_url: z.string().max(512).nullable().optional(),
  layout_wall: z.number().int().min(0).max(3).nullable().default(null),
  layout_offset: z.number().min(-60).max(60).nullable().default(null),
  layout_width: z.number().min(0.6).max(6).nullable().default(null),
  layout_mount: z.enum(['standee', 'wall']).default('standee'),
  hidden_in_room: z.boolean().default(false),
  layout_height: z.number().min(0.5).max(4).nullable().default(null),
  display_order: z.number().int().min(0).max(9999).optional(),
});
export type ExhibitInput = z.infer<typeof exhibitInputSchema>;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

async function writeTranslations(trx: typeof db, id: string, input: Pick<ExhibitInput, 'title' | 'description'>) {
  await trx('translations').where({ entity_type: 'exhibit', entity_id: id }).whereIn('field', ['title', 'description']).del();
  const rows: Record<string, unknown>[] = [];
  for (const language of LANGS) {
    for (const field of ['title', 'description'] as const) {
      const value = input[field][language]?.trim();
      // th เก็บในตารางหลักอยู่แล้ว แต่ใส่ไว้ด้วยเพื่อให้โครงสร้างเหมือนข้อมูลชุดตัวอย่าง
      if (value) rows.push({ id: uuidv4(), entity_type: 'exhibit', entity_id: id, language, field, value });
    }
  }
  if (rows.length) await trx('translations').insert(rows);
}

/** ข้อมูลสำหรับหน้าจัดวาง: ห้องทั้งหมด + ชิ้นงานทุกชิ้นพร้อมข้อความ 3 ภาษา */
export async function getLayout(exhibitionId: string) {
  const exhibition = await db('exhibitions').where({ id: exhibitionId }).first('id', 'title');
  if (!exhibition) throw NotFound('Exhibition');
  const rooms = await db('rooms')
    .where({ exhibition_id: exhibitionId })
    .orderBy(['floor_level', 'display_order'])
    .select('id', 'slug', 'name', 'floor_level', 'position_x', 'position_z', 'size_width', 'size_height', 'display_order', 'room_style', 'is_custom', 'doors_custom', 'show_niches', 'show_windows', 'windows_custom', 'wall_images');
  const doorsOf = await loadDoors(rooms);
  const windowsOf = await loadWindows(rooms);
  const roomTr = rooms.length
    ? await db('translations').where({ entity_type: 'room', field: 'name' }).whereIn('entity_id', rooms.map((r) => r.id))
    : [];
  const roomName = (id: string, th: string) => ({
    th,
    en: roomTr.find((t) => t.entity_id === id && t.language === 'en')?.value ?? '',
    zh: roomTr.find((t) => t.entity_id === id && t.language === 'zh')?.value ?? '',
  });
  const roomIds = rooms.map((r) => r.id);
  const exhibits = roomIds.length ? await db('exhibits').whereIn('room_id', roomIds).orderBy(['room_id', 'display_order']) : [];
  const tr = exhibits.length
    ? await db('translations')
        .where({ entity_type: 'exhibit' })
        .whereIn('entity_id', exhibits.map((e) => e.id))
        .whereIn('field', ['title', 'description'])
    : [];
  const trMap = new Map<string, string>();
  for (const t of tr) trMap.set(`${t.entity_id}|${t.language}|${t.field}`, t.value);
  const pick = (id: string, field: 'title' | 'description', th: string | null) => ({
    th: th ?? '',
    en: trMap.get(`${id}|en|${field}`) ?? '',
    zh: trMap.get(`${id}|zh|${field}`) ?? '',
  });
  return {
    exhibition,
    rooms: rooms.map((r) => ({ ...r, name_i18n: roomName(r.id, r.name), is_custom: Boolean(r.is_custom), show_niches: r.show_niches == null ? null : Boolean(r.show_niches), show_windows: r.show_windows == null ? null : Boolean(r.show_windows), doors_custom: Boolean(r.doors_custom), doors: doorsOf(r.id), windows: windowsOf(r.id), wall_images: parseJson(r.wall_images) })),
    exhibits: exhibits.map((e) => ({
      id: e.id,
      room_id: e.room_id,
      slug: e.slug,
      category: e.category,
      title: pick(e.id, 'title', e.title),
      description: pick(e.id, 'description', e.description),
      image_urls: typeof e.image_urls === 'string' ? JSON.parse(e.image_urls) : (e.image_urls ?? []),
      layout_wall: e.layout_wall,
      layout_offset: e.layout_offset,
      layout_width: e.layout_width,
      layout_mount: e.layout_mount === 'wall' ? 'wall' : 'standee',
      layout_height: e.layout_height,
      hidden_in_room: Boolean(e.hidden_in_room),
      is_custom: Boolean(e.is_custom),
      display_order: e.display_order,
    })),
  };
}

export async function saveExhibit(input: ExhibitInput, id?: string) {
  return db.transaction(async (trx) => {
    const t = trx as unknown as typeof db;
    let roomId = input.room_id;
    let existing: Record<string, unknown> | undefined;
    if (id) {
      existing = await t('exhibits').where({ id }).first();
      if (!existing) throw NotFound('Exhibit');
      roomId = roomId ?? (existing.room_id as string);
    }
    if (!roomId) throw BadRequest('กรุณาเลือกห้อง');
    const room = await t('rooms').where({ id: roomId }).first('id');
    if (!room) throw BadRequest('ไม่พบห้อง');

    const layout = {
      layout_wall: input.layout_wall,
      layout_offset: input.layout_wall === null ? null : input.layout_offset,
      layout_width: input.layout_width,
      layout_mount: input.layout_mount,
      hidden_in_room: input.hidden_in_room,
      layout_height: input.layout_mount === 'wall' ? input.layout_height : null,
    };
    const base = {
      room_id: roomId,
      title: input.title.th.trim(),
      description: input.description.th.trim() || null,
      category: input.category,
      image_urls: JSON.stringify(input.image_urls),
      video_url: input.video_url || null,
      is_custom: true,
      ...layout,
    };

    let exhibitId = id;
    if (id) {
      await t('exhibits').where({ id }).update({ ...base, ...(input.display_order !== undefined ? { display_order: input.display_order } : {}) });
    } else {
      exhibitId = uuidv4();
      const max = await t('exhibits').where({ room_id: roomId }).max({ m: 'display_order' }).first();
      const baseSlug = slugify(input.title.en) || 'exhibit';
      let slug = baseSlug;
      for (let i = 2; await t('exhibits').where({ room_id: roomId, slug }).first('id'); i++) slug = `${baseSlug}-${i}`;
      await t('exhibits').insert({
        id: exhibitId,
        slug,
        position_x: 0,
        position_y: 1.6,
        position_z: 0,
        display_order: input.display_order ?? Number(max?.m ?? 0) + 1,
        ...base,
      });
    }

    await writeTranslations(t, exhibitId!, input);

    // หมุด (hotspot) ของชิ้นงาน — สร้างถ้ายังไม่มี และอัปเดตข้อความให้ตรงกับชื่อ/คำอธิบาย
    const hs = await t('hotspots').where({ exhibit_id: exhibitId }).first('id');
    const hsFields = { title: base.title, description: (base.description ?? '').slice(0, 250) || null };
    if (hs) await t('hotspots').where({ exhibit_id: exhibitId }).update(hsFields);
    else {
      const slugRow = await t('exhibits').where({ id: exhibitId }).first('slug');
      await t('hotspots').insert({
        id: uuidv4(),
        exhibit_id: exhibitId,
        position_x: 0,
        position_y: 2.85,
        position_z: 0,
        action_type: 'info',
        action_data: JSON.stringify({ exhibit_slug: slugRow?.slug }),
        is_active: true,
        ...hsFields,
      });
    }
    return exhibitId!;
  });
}

export async function deleteExhibit(id: string) {
  const found = await db('exhibits').where({ id }).first('id');
  if (!found) throw NotFound('Exhibit');
  await db.transaction(async (trx) => {
    const t = trx as unknown as typeof db;
    const hs = (await t('hotspots').where({ exhibit_id: id }).pluck('id')) as string[];
    await t('translations')
      .whereIn('entity_id', [id, ...hs])
      .del();
    await t('hotspots').where({ exhibit_id: id }).del();
    await t('exhibits').where({ id }).del();
  });
}

const MAGIC: { ext: string; test: (b: Buffer) => boolean }[] = [
  { ext: '.jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: '.png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: '.webp', test: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
];

/** บันทึกภาพที่อัปโหลด — ตรวจชนิดไฟล์จากเนื้อไฟล์จริง (ไม่เชื่อนามสกุล) */
export function saveImage(body: Buffer): string {
  if (!Buffer.isBuffer(body) || !body.length) throw BadRequest('ไฟล์ว่างเปล่า');
  if (body.length > MAX_IMAGE_BYTES) throw new AppError(413, 'TOO_LARGE', 'ภาพใหญ่เกิน 8 MB');
  const kind = MAGIC.find((m) => m.test(body));
  if (!kind) throw BadRequest('รองรับเฉพาะภาพ JPG, PNG, WebP');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${uuidv4()}${kind.ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), body);
  return `${UPLOAD_URL}/${name}`;
}
