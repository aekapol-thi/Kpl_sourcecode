"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seed = seed;
const chiangrai_1 = require("../src/content/chiangrai");
/**
 * ข้อมูลเริ่มต้นตอนติดตั้ง (เลือก "ใส่ข้อมูลตัวอย่าง" ในหน้าติดตั้ง)
 * เนื้อหาจริงอยู่ที่ src/content/chiangrai.ts — ไฟล์เดียวกับที่ใช้อัปเดตอัตโนมัติตอน Restart App
 */
async function seed(knex) {
    await knex('analytics').del();
    await knex('chat_messages').del();
    await knex('translations').del();
    await knex('tour_routes').del();
    await knex('hotspots').del();
    await knex('exhibits').del();
    await knex('rooms').del();
    await knex('exhibitions').del();
    await (0, chiangrai_1.applyChiangRaiContent)(knex);
    // บันทึกเวอร์ชันไว้ จะได้ไม่อัปเดตซ้ำตอนเริ่มระบบครั้งถัดไป
    if (await knex.schema.hasTable('content_versions')) {
        await knex('content_versions').where({ slug: chiangrai_1.CHIANGRAI_SLUG }).del();
        await knex('content_versions').insert({ slug: chiangrai_1.CHIANGRAI_SLUG, version: chiangrai_1.CHIANGRAI_CONTENT_VERSION, applied_at: new Date() });
    }
}
//# sourceMappingURL=001_chiangrai_old_city_hall.js.map