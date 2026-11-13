import type { Knex } from 'knex';

/**
 * ให้ Admin กำหนดตำแหน่งวางภาพ/ขนาดกรอบเองได้
 *  - layout_wall   : ผนังที่วางภาพ 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า (NULL = ให้ระบบจัดวางอัตโนมัติ)
 *  - layout_offset : ตำแหน่งตามแนวผนัง เป็นเมตรจากกึ่งกลางผนัง
 *  - layout_width  : ความกว้างสูงสุดของกรอบ (เมตร) NULL = ค่าอัตโนมัติ
 *  - is_custom     : ชิ้นงานที่ Admin สร้าง/แก้ไขเอง — การอัปเดตเนื้อหาชุดตัวอย่างจะไม่ลบทิ้ง
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.tinyint('layout_wall').nullable();
    t.float('layout_offset').nullable();
    t.float('layout_width').nullable();
    t.boolean('is_custom').notNullable().defaultTo(false);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.dropColumn('layout_wall');
    t.dropColumn('layout_offset');
    t.dropColumn('layout_width');
    t.dropColumn('is_custom');
  });
}
