import type { Knex } from 'knex';

/**
 * hidden_in_room = ซ่อนภาพออกจากห้องจัดแสดง (ผู้ชมไม่เห็นในฉาก 3 มิติ/ทัวร์) แต่ข้อมูลยังอยู่ในระบบ
 * Admin เปิดกลับมาแสดงได้ทุกเมื่อ และ AI/การค้นหายังใช้ข้อมูลชิ้นงานนี้ได้
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.boolean('hidden_in_room').notNullable().defaultTo(false);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.dropColumn('hidden_in_room');
  });
}
