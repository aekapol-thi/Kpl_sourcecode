"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ห้องจัดแสดงที่ Admin สร้างเอง + ประตูที่กำหนดเอง
 *  - rooms.room_style  : 'arched' | 'timber' (NULL = ใช้กฎเดิมตามชื่อ/ชั้นของห้องตัวอย่าง)
 *  - rooms.is_custom   : ห้องที่ Admin สร้าง — การอัปเดตเนื้อหาชุดตัวอย่างจะไม่ลบทิ้ง
 *  - rooms.doors_custom: true = ใช้ประตูตามตาราง room_doors เท่านั้น (อาจไม่มีประตูเลยก็ได้)
 *                        false = ใช้ประตูอัตโนมัติแบบเดิม (ไปห้องก่อนหน้า/ถัดไป ของห้องตัวอย่าง)
 *  - room_doors        : ประตูของแต่ละห้อง — ผนัง (0=หลัง 1=ซ้าย 2=ขวา 3=หน้า) ตำแหน่งตามแนวผนัง (เมตรจากกึ่งกลาง) และห้องปลายทาง
 */
async function up(knex) {
    await knex.schema.alterTable('rooms', (t) => {
        t.string('room_style', 12).nullable();
        t.boolean('is_custom').notNullable().defaultTo(false);
        t.boolean('doors_custom').notNullable().defaultTo(false);
    });
    await knex.schema.createTable('room_doors', (t) => {
        t.uuid('id').primary();
        t.uuid('room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
        t.uuid('to_room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
        t.tinyint('wall').notNullable();
        t.float('door_offset').notNullable().defaultTo(0);
        t.integer('sort_order').notNullable().defaultTo(0);
    });
    await knex.schema.raw('create index room_doors_room_idx on room_doors (room_id)');
}
async function down(knex) {
    await knex.schema.dropTableIfExists('room_doors');
    await knex.schema.alterTable('rooms', (t) => {
        t.dropColumn('room_style');
        t.dropColumn('is_custom');
        t.dropColumn('doors_custom');
    });
}
//# sourceMappingURL=20261020000000_custom_rooms.js.map