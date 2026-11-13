"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seed = seed;
const rambhai_1 = require("../src/content/rambhai");
/** ข้อมูลเริ่มต้นตอนติดตั้ง (เลือก "ใส่ข้อมูลตัวอย่าง"): นิทรรศการรำไพพรรณี 2 รายการ + สถาบันพระปกเกล้า */
async function seed(knex) {
    await knex('analytics').del();
    await knex('chat_messages').del();
    await knex('translations').del();
    await knex('tour_routes').del();
    await knex('hotspots').del();
    await knex('exhibits').del();
    await knex('rooms').del();
    await knex('exhibitions').del();
    await (0, rambhai_1.applyRambhaiContent)(knex);
    // บันทึกเวอร์ชันไว้ จะได้ไม่อัปเดตซ้ำตอนเริ่มระบบครั้งถัดไป (slug ตรงกับ contentSync)
    if (await knex.schema.hasTable('content_versions')) {
        await knex('content_versions').where({ slug: 'rambhai-exhibitions' }).del();
        await knex('content_versions').insert({ slug: 'rambhai-exhibitions', version: rambhai_1.RAMBHAI_CONTENT_VERSION, applied_at: new Date() });
    }
}
