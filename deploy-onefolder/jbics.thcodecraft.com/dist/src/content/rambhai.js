"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RAMBHAI_SLUGS = exports.RAMBHAI_CONTENT_VERSION = exports.RAMBHAI_UNESCO_SLUG = exports.RAMBHAI_CENTENARY_SLUG = void 0;
exports.applyRambhaiContent = applyRambhaiContent;
exports.rambhaiImagePlan = rambhaiImagePlan;
const uuid_1 = require("uuid");
const chiangrai_1 = require("./chiangrai");
/**
 * เนื้อหานิทรรศการ "เทิดพระเกียรติสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7"
 *   1) "100 ปี สถาปนาบรมราชินี"            — 4 โซน
 *   2) "ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ" — 4 โซน
 *
 * ข้อความภาษาไทยของทุกบอร์ดคัดลอกตรงจาก "บทนิทรรศการรัศมีรำไพ (ออนไลน์)" ที่ผู้ใช้จัดส่ง ไม่แต่งเพิ่ม
 * ภาพทุกภาพมาจากโฟลเดอร์ "ภาพประกอบนิทรรศการ Online" (public/images/exhibits/rambhai/real)
 * ภาษาอังกฤษ/จีนของ "คำบรรยายบอร์ด" ปล่อยว่าง → ระบบแสดงภาษาไทยแทน ใช้ปุ่มแปลด้วย AI ใน Admin เติมได้
 *
 * เพิ่มเลขเวอร์ชันทุกครั้งที่แก้ไฟล์นี้หรือ rambhai.data.json — contentSync จะนำเข้าใหม่ตอน Restart App
 * (การนำเข้าใหม่จะเขียนทับชิ้นงานของ 2 นิทรรศการนี้ที่ Admin แก้ไว้)
 */
exports.RAMBHAI_CENTENARY_SLUG = 'rambhai-100-years-queen-consort';
exports.RAMBHAI_UNESCO_SLUG = 'rambhai-unesco-royal-works';
exports.RAMBHAI_CONTENT_VERSION = 3;
exports.RAMBHAI_SLUGS = [exports.RAMBHAI_CENTENARY_SLUG, exports.RAMBHAI_UNESCO_SLUG];
// เนื้อหานิทรรศการ (ข้อความตามบทนิทรรศการออนไลน์ + รายการภาพ) อยู่ในไฟล์ rambhai.data.json
const EXHIBITIONS = require('./rambhai.data.json').exhibitions;
const ROOM_W = 16;
const ROOM_H = 12;
const CORNER_MARGIN = 1.4;
const STANDEE_GAP = 1.1;
/** ตำแหน่งห้อง (x, z) ภายในแต่ละนิทรรศการ — แยกพื้นที่ของแต่ละนิทรรศการจากกัน */
const ROOM_POSITIONS = [
    [0, 0],
    [20, 0],
    [20, 20],
    [0, 20],
];
/** ลำดับผนังที่วางบอร์ด: 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า (ดู ExhibitFrameLayer) */
const WALL_ORDER = [0, 1];
async function applyRambhaiContent(knex) {
    for (const def of EXHIBITIONS)
        await applyExhibition(knex, def);
}
async function applyExhibition(knex, def) {
    const existing = await knex('exhibitions').where({ slug: def.slug }).first('id');
    if (existing)
        await (0, chiangrai_1.removeExhibitionContent)(knex, existing.id);
    const translations = [];
    const addTr = (entity_type, entity_id, field, values) => {
        ['th', 'en', 'zh'].forEach((language) => translations.push({ id: (0, uuid_1.v4)(), entity_type, entity_id, language, field, value: values[language] }));
    };
    // ---------- exhibition ----------
    const exhibitionId = existing?.id ?? (0, uuid_1.v4)();
    const row = {
        slug: def.slug,
        title: def.title.th,
        description: def.description.th,
        floor_plan_url: '/models/floorplan.glb',
        is_published: true,
        created_at: new Date(def.createdAt),
    };
    if (existing) {
        // คงสถานะเปิด/ปิดที่ผู้ดูแลตั้งไว้ใน Admin Portal
        const { is_published: _keep, ...contentOnly } = row;
        await knex('exhibitions').where({ id: exhibitionId }).update(contentOnly);
    }
    else {
        await knex('exhibitions').insert({ id: exhibitionId, ...row });
    }
    addTr('exhibition', exhibitionId, 'title', def.title);
    addTr('exhibition', exhibitionId, 'description', def.description);
    // ---------- rooms (1 โซน = 1 ห้อง) ----------
    const rooms = def.zones.map((z, i) => ({
        id: (0, uuid_1.v4)(),
        zone: z,
        x: ROOM_POSITIONS[i][0],
        z: ROOM_POSITIONS[i][1],
        order: i + 1,
    }));
    await knex('rooms').insert(rooms.map((r) => ({
        id: r.id,
        exhibition_id: exhibitionId,
        slug: r.zone.slug,
        name: r.zone.name.th,
        floor_level: 1,
        position_x: r.x,
        position_y: 0,
        position_z: r.z,
        size_width: ROOM_W,
        size_height: ROOM_H,
        display_order: r.order,
        thumbnail_url: r.zone.thumbnail,
    })));
    rooms.forEach((r) => addTr('room', r.id, 'name', r.zone.name));
    // ---------- exhibits (บอร์ดในแต่ละโซน) ----------
    const exhibits = rooms.flatMap((room) => room.zone.boards.map((b, idx) => {
        const wallIdx = WALL_ORDER[idx % WALL_ORDER.length];
        const onWall = room.zone.boards.filter((_, k) => WALL_ORDER[k % WALL_ORDER.length] === wallIdx);
        const j = onWall.indexOf(b);
        const len = wallIdx === 1 || wallIdx === 2 ? ROOM_H : ROOM_W;
        const usable = len - CORNER_MARGIN * 2;
        const t = -usable / 2 + (usable / onWall.length) * (j + 0.5);
        const [x, z] = [
            [room.x + t, room.z - ROOM_H / 2 + STANDEE_GAP],
            [room.x - ROOM_W / 2 + STANDEE_GAP, room.z - t],
        ][wallIdx];
        return {
            ...b,
            id: (0, uuid_1.v4)(),
            roomId: room.id,
            order: idx + 1,
            x: +x.toFixed(2),
            z: +z.toFixed(2),
        };
    }));
    await knex('exhibits').insert(exhibits.map((e) => ({
        id: e.id,
        room_id: e.roomId,
        slug: e.slug,
        title: e.title.th,
        description: e.description.th,
        category: e.category,
        image_urls: JSON.stringify(e.images),
        video_url: e.video ?? null,
        position_x: e.x,
        position_y: 1.6,
        position_z: e.z,
        display_order: e.order,
    })));
    exhibits.forEach((e) => {
        addTr('exhibit', e.id, 'title', e.title);
        addTr('exhibit', e.id, 'description', e.description);
    });
    // ---------- hotspots ----------
    await knex('hotspots').insert(exhibits.map((e) => ({
        id: (0, uuid_1.v4)(),
        exhibit_id: e.id,
        position_x: e.x,
        position_y: 2.85,
        position_z: e.z,
        title: e.title.th,
        description: e.description.th.slice(0, 250),
        action_type: 'info',
        action_data: JSON.stringify({ exhibit_slug: e.slug }),
        is_active: true,
    })));
    // ---------- tour ----------
    const tourId = (0, uuid_1.v4)();
    await knex('tour_routes').insert({
        id: tourId,
        exhibition_id: exhibitionId,
        slug: def.tour.slug,
        name: def.tour.name.th,
        description: def.tour.description.th,
        room_sequence: JSON.stringify(rooms.map((r, i) => ({
            room_id: r.id,
            exhibit_ids: exhibits.filter((e) => e.roomId === r.id).map((e) => e.id),
            step: i + 1,
        }))),
        duration_minutes: 15,
        difficulty: 'easy',
        is_published: true,
    });
    addTr('tour', tourId, 'name', def.tour.name);
    addTr('tour', tourId, 'description', def.tour.description);
    await knex('translations').insert(translations);
}
/** (เดิมใช้สร้างภาพ placeholder) — ตอนนี้ใช้ภาพจริงแล้ว จึงไม่มีรายการที่ต้องสร้าง */
function rambhaiImagePlan() {
    return [];
}
//# sourceMappingURL=rambhai.js.map