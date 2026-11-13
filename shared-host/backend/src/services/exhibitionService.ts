import { db } from '../config/db';
import type { Language } from '../config';
import { NotFound } from '../utils/response';
import { loadTranslations, translate, type EntityKind } from './translationService';
import { loadDoors, loadWindows, parseJson } from './roomAdminService';

export interface Room {
  id: string;
  exhibition_id: string;
  slug: string;
  name: string;
  description: string | null;
  floor_level: number;
  position_x: number;
  position_y: number;
  position_z: number;
  size_width: number;
  size_height: number;
  thumbnail_url: string | null;
  display_order: number;
}

export interface Exhibit {
  id: string;
  room_id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  image_urls: string[];
  model_3d_url: string | null;
  audio_url: string | null;
  video_url: string | null;
  position_x: number;
  position_y: number;
  position_z: number;
  display_order: number;
}

const triState = (v: unknown): boolean | null => (v === null || v === undefined ? null : Boolean(v));

async function withTranslations<T extends { id: string }>(
  rows: T[],
  type: EntityKind,
  language: Language,
  fields: string[]
): Promise<T[]> {
  if (!rows.length) return rows;
  const map = await loadTranslations(
    language,
    rows.map((r) => ({ type, id: r.id }))
  );
  return rows.map((r) => translate(r, type, map, fields));
}

export async function listExhibitions(language: Language) {
  const rows = await db('exhibitions').select('*').where('is_published', true).orderBy('created_at');
  const translated = await withTranslations(rows, 'exhibition', language, ['title', 'description']);

  // สถิติสรุปต่อนิทรรศการ — ใช้แสดงบนหน้ารายการโดยไม่ต้องดึงรายละเอียดห้อง/ชิ้นงานทั้งหมด
  const stats = await db('rooms as r')
    .leftJoin('exhibits as e', function () {
      this.on('e.room_id', 'r.id').andOn('e.hidden_in_room', db.raw('0'));
    })
    .whereIn(
      'r.exhibition_id',
      translated.map((ex) => ex.id)
    )
    .groupBy('r.exhibition_id')
    .select('r.exhibition_id')
    .countDistinct('r.id as room_count')
    .countDistinct('e.id as exhibit_count')
    .countDistinct('r.floor_level as floor_count');

  const statsMap = new Map(stats.map((s) => [s.exhibition_id, s]));

  return translated.map((ex) => {
    const s = statsMap.get(ex.id);
    return {
      ...ex,
      room_count: Number(s?.room_count ?? 0),
      exhibit_count: Number(s?.exhibit_count ?? 0),
      floor_count: Number(s?.floor_count ?? 0),
    };
  });
}

export async function getExhibition(idOrSlug: string, language: Language) {
  const exhibition = await db('exhibitions')
    .select('*')
    .where((q) => q.where('slug', idOrSlug).orWhere('id', idOrSlug))
    .first();
  // นิทรรศการที่ผู้ดูแลปิดไว้ เข้าผ่านลิงก์ตรงไม่ได้เช่นกัน
  if (!exhibition || !exhibition.is_published) throw NotFound('Exhibition');

  const rooms: Room[] = await db('rooms')
    .select('*')
    .where('exhibition_id', exhibition.id)
    .orderBy(['floor_level', 'display_order']);

  const [translatedExhibition] = await withTranslations([exhibition], 'exhibition', language, [
    'title',
    'description',
  ]);
  const translatedRooms = await withTranslations(rooms, 'room', language, ['name', 'description']);

  const doorsOf = await loadDoors(rooms as unknown as { id: string; doors_custom?: unknown }[]);
  const windowsOf = await loadWindows(rooms as unknown as { id: string; windows_custom?: unknown }[]);

  const exhibitCounts = await db('exhibits')
    .select('room_id')
    .count<{ room_id: string; count: string }[]>('* as count')
    .whereIn(
      'room_id',
      rooms.map((r) => r.id)
    )
    .where('hidden_in_room', false)
    .groupBy('room_id');
  const countMap = new Map(exhibitCounts.map((c) => [c.room_id, Number(c.count)]));

  return {
    ...translatedExhibition,
    rooms: translatedRooms.map((r) => ({
      ...r,
      exhibit_count: countMap.get(r.id) ?? 0,
      is_custom: Boolean((r as unknown as { is_custom?: unknown }).is_custom),
      // MySQL ส่ง tinyint เป็น 0/1 — แปลงเป็น true/false (null = ค่าเดิมของห้อง)
      show_niches: triState((r as unknown as { show_niches?: unknown }).show_niches),
      show_windows: triState((r as unknown as { show_windows?: unknown }).show_windows),
      doors: doorsOf(r.id),
      windows: windowsOf(r.id),
      wall_images: parseJson((r as unknown as { wall_images?: unknown }).wall_images),
    })),
    floors: [...new Set(rooms.map((r) => r.floor_level))].sort((a, b) => a - b),
  };
}

export async function getRoom(id: string, language: Language) {
  const room = await db('rooms')
    .select('*')
    .where((q) => q.where('id', id).orWhere('slug', id))
    .first();
  if (!room) throw NotFound('Room');
  const [translated] = await withTranslations([room], 'room', language, ['name', 'description']);
  return translated;
}

/** ชิ้นงานทั้งหมดของนิทรรศการ — โหลดครั้งเดียวตอนเข้า scene 3D เพื่อวางภาพบนผนัง */
export async function listExhibitionExhibits(exhibitionId: string, language: Language) {
  const rows: Exhibit[] = await db('exhibits as e')
    .join('rooms as r', 'r.id', 'e.room_id')
    .where('r.exhibition_id', exhibitionId)
    .andWhere('e.hidden_in_room', false)
    .select('e.*')
    .orderBy(['e.room_id', 'e.display_order']);
  return withTranslations(rows, 'exhibit', language, ['title', 'description']);
}

export async function listRoomExhibits(roomId: string, language: Language) {
  const rows: Exhibit[] = await db('exhibits')
    .select('*')
    .where('room_id', roomId)
    .andWhere('hidden_in_room', false)
    .orderBy('display_order');
  return withTranslations(rows, 'exhibit', language, ['title', 'description']);
}

export async function getExhibit(id: string, language: Language) {
  const exhibit = await db('exhibits')
    .select('*')
    .where((q) => q.where('id', id).orWhere('slug', id))
    .first();
  if (!exhibit) throw NotFound('Exhibit');

  const [translated] = await withTranslations([exhibit], 'exhibit', language, [
    'title',
    'description',
  ]);
  const hotspots = await listExhibitHotspots(exhibit.id, language);
  const related = await db('exhibits')
    .select('id', 'slug', 'title', 'category', 'image_urls')
    .where('category', exhibit.category)
    .whereNot('id', exhibit.id)
    .limit(4);

  return { ...translated, hotspots, related_exhibits: related };
}

export async function listExhibitHotspots(exhibitId: string, language: Language) {
  const rows = await db('hotspots')
    .select('*')
    .where({ exhibit_id: exhibitId, is_active: true })
    .orderBy('created_at');
  return withTranslations(rows, 'hotspot', language, ['title', 'description']);
}

export async function getHotspot(id: string, language: Language) {
  const hotspot = await db('hotspots').select('*').where('id', id).first();
  if (!hotspot) throw NotFound('Hotspot');
  const [translated] = await withTranslations([hotspot], 'hotspot', language, [
    'title',
    'description',
  ]);
  return translated;
}

/** hotspot ทั้งหมดของนิทรรศการ — โหลดครั้งเดียวตอนเข้า scene 3D */
export async function listExhibitionHotspots(exhibitionId: string, language: Language) {
  const rows = await db('hotspots as h')
    .join('exhibits as e', 'e.id', 'h.exhibit_id')
    .join('rooms as r', 'r.id', 'e.room_id')
    .where('r.exhibition_id', exhibitionId)
    .andWhere('h.is_active', true)
    .andWhere('e.hidden_in_room', false)
    .select(
      'h.*',
      'e.slug as exhibit_slug',
      'e.room_id as room_id',
      'r.floor_level as floor_level'
    );
  return withTranslations(rows, 'hotspot', language, ['title', 'description']);
}

export async function listTours(exhibitionId: string | undefined, language: Language) {
  const q = db('tour_routes').select('*').where('is_published', true);
  if (exhibitionId) q.andWhere('exhibition_id', exhibitionId);
  const rows = await q.orderBy('duration_minutes');
  return withTranslations(rows, 'tour', language, ['name', 'description']);
}

export async function getTour(id: string, language: Language) {
  const tour = await db('tour_routes')
    .select('*')
    .where((q) => q.where('id', id).orWhere('slug', id))
    .first();
  if (!tour) throw NotFound('Tour');

  const [translated] = await withTranslations([tour], 'tour', language, ['name', 'description']);

  const sequence: Array<{ room_id: string; exhibit_ids: string[]; step: number }> =
    typeof tour.room_sequence === 'string' ? JSON.parse(tour.room_sequence) : tour.room_sequence;

  const roomIds = sequence.map((s) => s.room_id);
  const rooms = roomIds.length
    ? await withTranslations(
        await db('rooms').select('*').whereIn('id', roomIds),
        'room',
        language,
        ['name', 'description']
      )
    : [];
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const exhibitIds = sequence.flatMap((s) => s.exhibit_ids ?? []);
  const exhibits = exhibitIds.length
    ? await withTranslations(
        await db('exhibits').select('*').whereIn('id', exhibitIds).andWhere('hidden_in_room', false),
        'exhibit',
        language,
        ['title', 'description']
      )
    : [];
  const exhibitMap = new Map(exhibits.map((e) => [e.id, e]));

  return {
    ...translated,
    steps: sequence
      .sort((a, b) => a.step - b.step)
      .map((s) => ({
        step: s.step,
        room: roomMap.get(s.room_id) ?? null,
        exhibits: (s.exhibit_ids ?? []).map((id) => exhibitMap.get(id)).filter(Boolean),
      })),
  };
}

export async function searchExhibits(query: string, language: Language, limit = 20) {
  const term = `%${query.toLowerCase()}%`;
  const rows = await db('exhibits as e')
    .leftJoin('translations as t', function () {
      this.on('t.entity_id', '=', 'e.id')
        .andOn('t.entity_type', '=', db.raw('?', ['exhibit']))
        .andOn('t.language', '=', db.raw('?', [language]));
    })
    .whereRaw('lower(e.title) like ?', [term])
    .orWhereRaw('lower(e.description) like ?', [term])
    .orWhereRaw('lower(t.value) like ?', [term])
    // MySQL ไม่มี DISTINCT ON แบบ Postgres — ใช้ DISTINCT ธรรมดาแทน
    // (ใช้ได้เพราะ select เฉพาะ e.* ค่าเหมือนกันทุกแถวของ id เดียวกัน ไม่ว่าจะ join โดนคำแปลไหน)
    .distinct('e.*')
    .limit(limit);

  return withTranslations(rows, 'exhibit', language, ['title', 'description']);
}
