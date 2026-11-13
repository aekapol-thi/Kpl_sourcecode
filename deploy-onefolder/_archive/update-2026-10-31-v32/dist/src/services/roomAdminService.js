"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateRoomSchema = exports.createRoomSchema = exports.ROOM_SIZES = void 0;
exports.parseJson = parseJson;
exports.createRoom = createRoom;
exports.updateRoom = updateRoom;
exports.deleteRoom = deleteRoom;
exports.loadDoors = loadDoors;
exports.loadWindows = loadWindows;
const uuid_1 = require("uuid");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const response_1 = require("../utils/response");
/**
 * จัดการห้องจัดแสดงจาก Admin Portal: สร้าง/แก้ไข/ลบห้อง และกำหนดประตูเชื่อมระหว่างห้อง
 * ขนาดห้องเลือกได้เฉพาะแบบสำเร็จรูป (เล็ก/กลาง/ใหญ่) เพื่อให้ผนัง ซุ้ม และการจัดวางภาพสมดุลเสมอ
 */
exports.ROOM_SIZES = {
    small: { w: 10, d: 8 },
    medium: { w: 14, d: 10 },
    large: { w: 18, d: 12 },
};
const LANGS = ['th', 'en', 'zh'];
const GAP_BETWEEN_ROOMS = 4;
const l3 = zod_1.z.object({ th: zod_1.z.string().trim().min(1, 'กรุณากรอกชื่อห้องภาษาไทย').max(200), en: zod_1.z.string().trim().max(200).default(''), zh: zod_1.z.string().trim().max(200).default('') });
const doorSchema = zod_1.z.object({
    wall: zod_1.z.number().int().min(0).max(3),
    offset: zod_1.z.number().min(-30).max(30),
    to_room_id: zod_1.z.string().uuid(),
});
const windowSchema = zod_1.z.object({
    wall: zod_1.z.number().int().min(0).max(3),
    offset: zod_1.z.number().min(-30).max(30),
    width: zod_1.z.number().min(0.8).max(2.4),
});
exports.createRoomSchema = zod_1.z.object({
    exhibition_id: zod_1.z.string().uuid(),
    name: l3,
    floor_level: zod_1.z.number().int().min(1).max(5).default(1),
    size: zod_1.z.enum(['small', 'medium', 'large']).default('medium'),
    room_style: zod_1.z.enum(['arched', 'timber']).default('timber'),
});
exports.updateRoomSchema = zod_1.z.object({
    name: l3.optional(),
    floor_level: zod_1.z.number().int().min(1).max(5).optional(),
    size: zod_1.z.enum(['small', 'medium', 'large']).optional(),
    room_style: zod_1.z.enum(['arched', 'timber']).optional(),
    /** ลักษณะผนัง (ใช้ได้กับทุกห้อง รวมห้องตัวอย่าง): ซุ้มโค้ง / หน้าต่าง มีหรือไม่มี */
    show_niches: zod_1.z.boolean().optional(),
    show_windows: zod_1.z.boolean().optional(),
    /** ภาพพื้นหลังผนัง: คีย์ '0'-'3' = ผนัง · ค่า = ที่อยู่ภาพ หรือ null = ลบ (ใช้ผนังปกติ) */
    wall_images: zod_1.z.record(zod_1.z.string().regex(/^[0-3]$/), zod_1.z.string().max(512).regex(/^(\/|https?:\/\/)/, 'ที่อยู่ภาพไม่ถูกต้อง').nullable()).optional(),
    /** null = ใช้หน้าต่างตามแบบห้อง · อาร์เรย์ (ว่างได้) = Admin วางเอง */
    windows: zod_1.z.array(windowSchema).max(16).nullable().optional(),
    /** null = ใช้ประตูอัตโนมัติแบบเดิม · อาร์เรย์ (ว่างได้) = กำหนดเอง */
    doors: zod_1.z.array(doorSchema).max(12).nullable().optional(),
});
const slugify = (s) => s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
async function writeRoomName(t, id, name) {
    await t('translations').where({ entity_type: 'room', entity_id: id, field: 'name' }).del();
    const rows = LANGS.filter((l) => name[l]).map((language) => ({ id: (0, uuid_1.v4)(), entity_type: 'room', entity_id: id, language, field: 'name', value: name[language] }));
    if (rows.length)
        await t('translations').insert(rows);
}
async function writeDoors(t, roomId, exhibitionId, doors) {
    await t('room_doors').where({ room_id: roomId }).del();
    if (doors === null) {
        await t('rooms').where({ id: roomId }).update({ doors_custom: false });
        return;
    }
    if (doors.length) {
        const targets = (await t('rooms').whereIn('id', [...new Set(doors.map((d) => d.to_room_id))]).where({ exhibition_id: exhibitionId }).pluck('id'));
        for (const d of doors) {
            if (d.to_room_id === roomId)
                throw (0, response_1.BadRequest)('ประตูต้องเชื่อมไปห้องอื่น ไม่ใช่ห้องเดิม');
            if (!targets.includes(d.to_room_id))
                throw (0, response_1.BadRequest)('ไม่พบห้องปลายทางของประตู');
        }
        await t('room_doors').insert(doors.map((d, i) => ({ id: (0, uuid_1.v4)(), room_id: roomId, to_room_id: d.to_room_id, wall: d.wall, door_offset: d.offset, sort_order: i })));
    }
    await t('rooms').where({ id: roomId }).update({ doors_custom: true });
}
async function writeWindows(t, roomId, windows) {
    await t('room_windows').where({ room_id: roomId }).del();
    if (windows === null) {
        await t('rooms').where({ id: roomId }).update({ windows_custom: false });
        return;
    }
    if (windows.length) {
        await t('room_windows').insert(windows.map((w, i) => ({ id: (0, uuid_1.v4)(), room_id: roomId, wall: w.wall, win_offset: w.offset, width: w.width, sort_order: i })));
    }
    await t('rooms').where({ id: roomId }).update({ windows_custom: true });
}
/** คอลัมน์ JSON: MySQL ส่งมาเป็นออบเจ็กต์ MariaDB ส่งมาเป็นข้อความ */
function parseJson(v) {
    if (v === null || v === undefined || v === '')
        return null;
    if (typeof v === 'string') {
        try {
            return JSON.parse(v);
        }
        catch {
            return null;
        }
    }
    return v;
}
async function createRoom(input) {
    return db_1.db.transaction(async (trx) => {
        const t = trx;
        const exhibition = await t('exhibitions').where({ id: input.exhibition_id }).first('id');
        if (!exhibition)
            throw (0, response_1.NotFound)('Exhibition');
        const size = exports.ROOM_SIZES[input.size];
        const rooms = await t('rooms').where({ exhibition_id: input.exhibition_id }).select('slug', 'floor_level', 'position_x', 'position_z', 'size_width', 'display_order');
        // วางต่อจากห้องขวาสุดของชั้นเดียวกัน เว้นช่องว่างให้ไม่ซ้อนกัน
        const sameFloor = rooms.filter((r) => r.floor_level === input.floor_level);
        const maxRight = sameFloor.length ? Math.max(...sameFloor.map((r) => r.position_x + r.size_width / 2)) : -GAP_BETWEEN_ROOMS - size.w / 2;
        const x = Math.round((maxRight + GAP_BETWEEN_ROOMS + size.w / 2) * 10) / 10;
        const z = sameFloor.length ? sameFloor[0].position_z : 0;
        const baseSlug = slugify(input.name.en) || 'room';
        const taken = new Set(rooms.map((r) => r.slug));
        let slug = baseSlug;
        for (let i = 2; taken.has(slug); i++)
            slug = `${baseSlug}-${i}`;
        const id = (0, uuid_1.v4)();
        await t('rooms').insert({
            id,
            exhibition_id: input.exhibition_id,
            slug,
            name: input.name.th,
            floor_level: input.floor_level,
            position_x: x,
            position_y: 0,
            position_z: z,
            size_width: size.w,
            size_height: size.d,
            display_order: Math.max(0, ...rooms.map((r) => r.display_order)) + 1,
            room_style: input.room_style,
            is_custom: true,
            doors_custom: true, // ห้องใหม่ไม่มีประตูอัตโนมัติ — Admin กำหนดเอง
        });
        await writeRoomName(t, id, input.name);
        return id;
    });
}
async function updateRoom(id, input) {
    await db_1.db.transaction(async (trx) => {
        const t = trx;
        const room = await t('rooms').where({ id }).first();
        if (!room)
            throw (0, response_1.NotFound)('Room');
        const isCustom = Boolean(room.is_custom);
        // ห้องตัวอย่างแก้ได้เฉพาะประตู (ชื่อ/ขนาดของห้องตัวอย่างกำหนดโดยเนื้อหาชุดตัวอย่าง)
        if (isCustom) {
            const patch = {};
            if (input.name)
                patch.name = input.name.th;
            if (input.floor_level)
                patch.floor_level = input.floor_level;
            if (input.size) {
                patch.size_width = exports.ROOM_SIZES[input.size].w;
                patch.size_height = exports.ROOM_SIZES[input.size].d;
            }
            if (input.room_style)
                patch.room_style = input.room_style;
            if (Object.keys(patch).length)
                await t('rooms').where({ id }).update(patch);
            if (input.name)
                await writeRoomName(t, id, input.name);
        }
        const walls = {};
        if (input.show_niches !== undefined)
            walls.show_niches = input.show_niches;
        if (input.show_windows !== undefined)
            walls.show_windows = input.show_windows;
        if (Object.keys(walls).length)
            await t('rooms').where({ id }).update(walls);
        if (input.wall_images) {
            const cur = parseJson(room.wall_images) ?? {};
            for (const [k, v] of Object.entries(input.wall_images)) {
                if (v === null)
                    delete cur[k];
                else
                    cur[k] = v;
            }
            await t('rooms').where({ id }).update({ wall_images: Object.keys(cur).length ? JSON.stringify(cur) : null });
        }
        if (input.windows !== undefined)
            await writeWindows(t, id, input.windows);
        if (input.doors !== undefined)
            await writeDoors(t, id, room.exhibition_id, input.doors);
    });
}
async function deleteRoom(id) {
    const room = await (0, db_1.db)('rooms').where({ id }).first();
    if (!room)
        throw (0, response_1.NotFound)('Room');
    if (!room.is_custom)
        throw (0, response_1.BadRequest)('ลบได้เฉพาะห้องที่สร้างเอง ห้องตัวอย่างลบไม่ได้');
    await db_1.db.transaction(async (trx) => {
        const t = trx;
        const exhibitIds = (await t('exhibits').where({ room_id: id }).pluck('id'));
        const hotspotIds = exhibitIds.length ? (await t('hotspots').whereIn('exhibit_id', exhibitIds).pluck('id')) : [];
        const entityIds = [id, ...exhibitIds, ...hotspotIds];
        await t('translations').whereIn('entity_id', entityIds).del();
        await t('rooms').where({ id }).del(); // exhibits / hotspots / room_doors ถูกลบตาม (CASCADE)
    });
}
/** ประตูที่กำหนดเองของห้อง (null = ใช้แบบอัตโนมัติ) */
async function loadDoors(rooms) {
    const ids = rooms.filter((r) => r.doors_custom).map((r) => r.id);
    const rows = ids.length ? await (0, db_1.db)('room_doors').whereIn('room_id', ids).orderBy('sort_order') : [];
    const map = new Map();
    for (const r of rooms)
        map.set(r.id, []);
    for (const d of rows)
        map.get(d.room_id)?.push({ id: d.id, wall: Number(d.wall), offset: Number(d.door_offset), to_room_id: d.to_room_id });
    return (roomId) => (rooms.find((r) => r.id === roomId)?.doors_custom ? (map.get(roomId) ?? []) : null);
}
/** หน้าต่างที่ Admin วางเอง (null = ใช้ตามแบบห้อง) */
async function loadWindows(rooms) {
    const ids = rooms.filter((r) => r.windows_custom).map((r) => r.id);
    const rows = ids.length ? await (0, db_1.db)('room_windows').whereIn('room_id', ids).orderBy('sort_order') : [];
    const map = new Map();
    for (const r of rooms)
        map.set(r.id, []);
    for (const w of rows)
        map.get(w.room_id)?.push({ id: w.id, wall: Number(w.wall), offset: Number(w.win_offset), width: Number(w.width) });
    return (roomId) => (rooms.find((r) => r.id === roomId)?.windows_custom ? (map.get(roomId) ?? []) : null);
}
//# sourceMappingURL=roomAdminService.js.map