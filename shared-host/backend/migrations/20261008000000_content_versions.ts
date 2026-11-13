import type { Knex } from 'knex';

/** บันทึกว่าเนื้อหานิทรรศการชุดไหนอัปเดตถึงเวอร์ชันอะไรแล้ว (ใช้กับระบบอัปเดตอัตโนมัติ) */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('content_versions', (t) => {
    t.string('slug', 120).primary();
    t.integer('version').notNullable();
    t.timestamp('applied_at').notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('content_versions');
}
