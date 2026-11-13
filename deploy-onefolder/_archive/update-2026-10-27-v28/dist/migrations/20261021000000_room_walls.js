"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ลักษณะผนังของห้อง (Admin เลือกได้เป็นรายห้อง)
 *  - show_niches  : ซุ้มทางเดินโค้งกลางผนังซ้าย-ขวา (ใช้ได้กับห้องแบบโถงซุ้มโค้ง) NULL = ค่าเดิมของห้อง (มี)
 *  - show_windows : หน้าต่างบนผนัง NULL = ค่าเดิมของห้อง (มี)
 */
async function up(knex) {
    await knex.schema.alterTable('rooms', (t) => {
        t.boolean('show_niches').nullable();
        t.boolean('show_windows').nullable();
    });
}
async function down(knex) {
    await knex.schema.alterTable('rooms', (t) => {
        t.dropColumn('show_niches');
        t.dropColumn('show_windows');
    });
}
//# sourceMappingURL=20261021000000_room_walls.js.map