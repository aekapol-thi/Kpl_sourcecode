"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * หน้าต่างที่ Admin วางเอง
 *  - rooms.windows_custom: true = ใช้หน้าต่างตามตาราง room_windows เท่านั้น (ไม่มีเลยก็ได้ = ผนังทึบ)
 *                          false = ใช้หน้าต่างตามแบบของห้อง
 *  - room_windows: ผนัง (0=หลัง 1=ซ้าย 2=ขวา 3=หน้า) · ตำแหน่งตามแนวผนัง (เมตรจากกึ่งกลาง) · ความกว้าง (เมตร)
 */
async function up(knex) {
    await knex.schema.alterTable('rooms', (t) => {
        t.boolean('windows_custom').notNullable().defaultTo(false);
    });
    await knex.schema.createTable('room_windows', (t) => {
        t.uuid('id').primary();
        t.uuid('room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
        t.tinyint('wall').notNullable();
        t.float('win_offset').notNullable().defaultTo(0);
        t.float('width').notNullable().defaultTo(1.3);
        t.integer('sort_order').notNullable().defaultTo(0);
    });
    await knex.schema.raw('create index room_windows_room_idx on room_windows (room_id)');
}
async function down(knex) {
    await knex.schema.dropTableIfExists('room_windows');
    await knex.schema.alterTable('rooms', (t) => {
        t.dropColumn('windows_custom');
    });
}
//# sourceMappingURL=20261022000000_room_windows.js.map