"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ให้ Admin กำหนดตำแหน่งวางภาพ/ขนาดกรอบเองได้
 *  - layout_wall   : ผนังที่วางภาพ 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า (NULL = ให้ระบบจัดวางอัตโนมัติ)
 *  - layout_offset : ตำแหน่งตามแนวผนัง เป็นเมตรจากกึ่งกลางผนัง
 *  - layout_width  : ความกว้างสูงสุดของกรอบ (เมตร) NULL = ค่าอัตโนมัติ
 *  - is_custom     : ชิ้นงานที่ Admin สร้าง/แก้ไขเอง — การอัปเดตเนื้อหาชุดตัวอย่างจะไม่ลบทิ้ง
 */
async function up(knex) {
    await knex.schema.alterTable('exhibits', (t) => {
        t.tinyint('layout_wall').nullable();
        t.float('layout_offset').nullable();
        t.float('layout_width').nullable();
        t.boolean('is_custom').notNullable().defaultTo(false);
    });
}
async function down(knex) {
    await knex.schema.alterTable('exhibits', (t) => {
        t.dropColumn('layout_wall');
        t.dropColumn('layout_offset');
        t.dropColumn('layout_width');
        t.dropColumn('is_custom');
    });
}
//# sourceMappingURL=20261015000000_exhibit_layout.js.map