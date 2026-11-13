import type { Knex } from 'knex';

/** ค่าตั้งค่าที่แก้ได้จาก Admin Portal (เช่น ตั้งค่า AI) — เก็บแบบ key/value */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('app_settings', (t) => {
    t.string('key', 120).primary();
    t.text('value');
    t.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('app_settings');
}
