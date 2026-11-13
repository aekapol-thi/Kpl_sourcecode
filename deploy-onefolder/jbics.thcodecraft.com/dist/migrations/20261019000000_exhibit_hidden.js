"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * hidden_in_room = ซ่อนภาพออกจากห้องจัดแสดง (ผู้ชมไม่เห็นในฉาก 3 มิติ/ทัวร์) แต่ข้อมูลยังอยู่ในระบบ
 * Admin เปิดกลับมาแสดงได้ทุกเมื่อ และ AI/การค้นหายังใช้ข้อมูลชิ้นงานนี้ได้
 */
async function up(knex) {
    await knex.schema.alterTable('exhibits', (t) => {
        t.boolean('hidden_in_room').notNullable().defaultTo(false);
    });
}
async function down(knex) {
    await knex.schema.alterTable('exhibits', (t) => {
        t.dropColumn('hidden_in_room');
    });
}
//# sourceMappingURL=20261019000000_exhibit_hidden.js.map