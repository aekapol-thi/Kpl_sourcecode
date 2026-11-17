"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listExhibitions = listExhibitions;
exports.getExhibition = getExhibition;
exports.getRoom = getRoom;
exports.listExhibitionExhibits = listExhibitionExhibits;
exports.listRoomExhibits = listRoomExhibits;
exports.getExhibit = getExhibit;
exports.listExhibitHotspots = listExhibitHotspots;
exports.getHotspot = getHotspot;
exports.listExhibitionHotspots = listExhibitionHotspots;
exports.listTours = listTours;
exports.getTour = getTour;
exports.searchExhibits = searchExhibits;
const db_1 = require("../config/db");
const response_1 = require("../utils/response");
const translationService_1 = require("./translationService");
const roomAdminService_1 = require("./roomAdminService");
const triState = (v) => (v === null || v === undefined ? null : Boolean(v));
async function withTranslations(rows, type, language, fields) {
    if (!rows.length)
        return rows;
    const map = await (0, translationService_1.loadTranslations)(language, rows.map((r) => ({ type, id: r.id })));
    // ชิ้นงาน: ภาพแยกตามภาษา (เช่น บอร์ดฉบับไทย/อังกฤษ) เก็บเป็นคำแปลของฟิลด์ image_urls (JSON) แล้วแปลงกลับเป็นอาร์เรย์
    const f = type === 'exhibit' ? [...fields, 'image_urls'] : fields;
    return rows.map((r) => {
        const out = (0, translationService_1.translate)(r, type, map, f);
        if (type === 'exhibit' && typeof out.image_urls === 'string') {
            try {
                out.image_urls = JSON.parse(out.image_urls);
            }
            catch {
                /* ไม่ใช่ JSON — คงค่าเดิม */
            }
        }
        return out;
    });
}
async function listExhibitions(language) {
    const rows = await (0, db_1.db)('exhibitions').select('*').where('is_published', true).orderBy('created_at');
    const translated = await withTranslations(rows, 'exhibition', language, ['title', 'description']);
    // สถิติสรุปต่อนิทรรศการ — ใช้แสดงบนหน้ารายการโดยไม่ต้องดึงรายละเอียดห้อง/ชิ้นงานทั้งหมด
    const stats = await (0, db_1.db)('rooms as r')
        .leftJoin('exhibits as e', function () {
        this.on('e.room_id', 'r.id').andOn('e.hidden_in_room', db_1.db.raw('0'));
    })
        .whereIn('r.exhibition_id', translated.map((ex) => ex.id))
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
async function getExhibition(idOrSlug, language) {
    const exhibition = await (0, db_1.db)('exhibitions')
        .select('*')
        .where((q) => q.where('slug', idOrSlug).orWhere('id', idOrSlug))
        .first();
    // นิทรรศการที่ผู้ดูแลปิดไว้ เข้าผ่านลิงก์ตรงไม่ได้เช่นกัน
    if (!exhibition || !exhibition.is_published)
        throw (0, response_1.NotFound)('Exhibition');
    const rooms = await (0, db_1.db)('rooms')
        .select('*')
        .where('exhibition_id', exhibition.id)
        .orderBy(['floor_level', 'display_order']);
    const [translatedExhibition] = await withTranslations([exhibition], 'exhibition', language, [
        'title',
        'description',
    ]);
    const translatedRooms = await withTranslations(rooms, 'room', language, ['name', 'description']);
    const doorsOf = await (0, roomAdminService_1.loadDoors)(rooms);
    const windowsOf = await (0, roomAdminService_1.loadWindows)(rooms);
    const exhibitCounts = await (0, db_1.db)('exhibits')
        .select('room_id')
        .count('* as count')
        .whereIn('room_id', rooms.map((r) => r.id))
        .where('hidden_in_room', false)
        .groupBy('room_id');
    const countMap = new Map(exhibitCounts.map((c) => [c.room_id, Number(c.count)]));
    return {
        ...translatedExhibition,
        rooms: translatedRooms.map((r) => ({
            ...r,
            exhibit_count: countMap.get(r.id) ?? 0,
            is_custom: Boolean(r.is_custom),
            // MySQL ส่ง tinyint เป็น 0/1 — แปลงเป็น true/false (null = ค่าเดิมของห้อง)
            show_niches: triState(r.show_niches),
            show_windows: triState(r.show_windows),
            doors: doorsOf(r.id),
            windows: windowsOf(r.id),
            wall_images: (0, roomAdminService_1.parseJson)(r.wall_images),
        })),
        floors: [...new Set(rooms.map((r) => r.floor_level))].sort((a, b) => a - b),
    };
}
async function getRoom(id, language) {
    const room = await (0, db_1.db)('rooms')
        .select('*')
        .where((q) => q.where('id', id).orWhere('slug', id))
        .first();
    if (!room)
        throw (0, response_1.NotFound)('Room');
    const [translated] = await withTranslations([room], 'room', language, ['name', 'description']);
    return translated;
}
/** ชิ้นงานทั้งหมดของนิทรรศการ — โหลดครั้งเดียวตอนเข้า scene 3D เพื่อวางภาพบนผนัง */
async function listExhibitionExhibits(exhibitionId, language) {
    const rows = await (0, db_1.db)('exhibits as e')
        .join('rooms as r', 'r.id', 'e.room_id')
        .where('r.exhibition_id', exhibitionId)
        .andWhere('e.hidden_in_room', false)
        .select('e.*')
        .orderBy(['e.room_id', 'e.display_order']);
    return withTranslations(rows, 'exhibit', language, ['title', 'description']);
}
async function listRoomExhibits(roomId, language) {
    const rows = await (0, db_1.db)('exhibits')
        .select('*')
        .where('room_id', roomId)
        .andWhere('hidden_in_room', false)
        .orderBy('display_order');
    return withTranslations(rows, 'exhibit', language, ['title', 'description']);
}
async function getExhibit(id, language) {
    const exhibit = await (0, db_1.db)('exhibits')
        .select('*')
        .where((q) => q.where('id', id).orWhere('slug', id))
        .first();
    if (!exhibit)
        throw (0, response_1.NotFound)('Exhibit');
    const [translated] = await withTranslations([exhibit], 'exhibit', language, [
        'title',
        'description',
    ]);
    const hotspots = await listExhibitHotspots(exhibit.id, language);
    // ชิ้นงานที่เกี่ยวข้อง = ชิ้นอื่นในนิทรรศการเดียวกัน (ห้องเดียวกันขึ้นก่อน) — ไม่ดึงข้ามนิทรรศการ
    const room = await (0, db_1.db)('rooms').select('exhibition_id').where('id', exhibit.room_id).first();
    const related = room
        ? await (0, db_1.db)('exhibits as e')
            .join('rooms as r', 'r.id', 'e.room_id')
            .select('e.id', 'e.slug', 'e.title', 'e.category', 'e.image_urls')
            .where('r.exhibition_id', room.exhibition_id)
            .whereNot('e.id', exhibit.id)
            .orderByRaw('(e.room_id = ?) desc', [exhibit.room_id])
            .orderBy('r.display_order')
            .orderBy('e.display_order')
            .limit(6)
        : [];
    return { ...translated, hotspots, related_exhibits: await withTranslations(related, 'exhibit', language, ['title']) };
}
async function listExhibitHotspots(exhibitId, language) {
    const rows = await (0, db_1.db)('hotspots')
        .select('*')
        .where({ exhibit_id: exhibitId, is_active: true })
        .orderBy('created_at');
    return withTranslations(rows, 'hotspot', language, ['title', 'description']);
}
async function getHotspot(id, language) {
    const hotspot = await (0, db_1.db)('hotspots').select('*').where('id', id).first();
    if (!hotspot)
        throw (0, response_1.NotFound)('Hotspot');
    const [translated] = await withTranslations([hotspot], 'hotspot', language, [
        'title',
        'description',
    ]);
    return translated;
}
/** hotspot ทั้งหมดของนิทรรศการ — โหลดครั้งเดียวตอนเข้า scene 3D */
async function listExhibitionHotspots(exhibitionId, language) {
    const rows = await (0, db_1.db)('hotspots as h')
        .join('exhibits as e', 'e.id', 'h.exhibit_id')
        .join('rooms as r', 'r.id', 'e.room_id')
        .where('r.exhibition_id', exhibitionId)
        .andWhere('h.is_active', true)
        .andWhere('e.hidden_in_room', false)
        .select('h.*', 'e.slug as exhibit_slug', 'e.room_id as room_id', 'r.floor_level as floor_level');
    return withTranslations(rows, 'hotspot', language, ['title', 'description']);
}
async function listTours(exhibitionId, language) {
    const q = (0, db_1.db)('tour_routes').select('*').where('is_published', true);
    if (exhibitionId)
        q.andWhere('exhibition_id', exhibitionId);
    const rows = await q.orderBy('duration_minutes');
    return withTranslations(rows, 'tour', language, ['name', 'description']);
}
async function getTour(id, language) {
    const tour = await (0, db_1.db)('tour_routes')
        .select('*')
        .where((q) => q.where('id', id).orWhere('slug', id))
        .first();
    if (!tour)
        throw (0, response_1.NotFound)('Tour');
    const [translated] = await withTranslations([tour], 'tour', language, ['name', 'description']);
    const sequence = typeof tour.room_sequence === 'string' ? JSON.parse(tour.room_sequence) : tour.room_sequence;
    const roomIds = sequence.map((s) => s.room_id);
    const rooms = roomIds.length
        ? await withTranslations(await (0, db_1.db)('rooms').select('*').whereIn('id', roomIds), 'room', language, ['name', 'description'])
        : [];
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const exhibitIds = sequence.flatMap((s) => s.exhibit_ids ?? []);
    const exhibits = exhibitIds.length
        ? await withTranslations(await (0, db_1.db)('exhibits').select('*').whereIn('id', exhibitIds).andWhere('hidden_in_room', false), 'exhibit', language, ['title', 'description'])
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
async function searchExhibits(query, language, limit = 20) {
    const term = `%${query.toLowerCase()}%`;
    const rows = await (0, db_1.db)('exhibits as e')
        .leftJoin('translations as t', function () {
        this.on('t.entity_id', '=', 'e.id')
            .andOn('t.entity_type', '=', db_1.db.raw('?', ['exhibit']))
            .andOn('t.language', '=', db_1.db.raw('?', [language]));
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
//# sourceMappingURL=exhibitionService.js.map