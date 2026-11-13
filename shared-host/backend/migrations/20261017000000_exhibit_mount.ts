import type { Knex } from 'knex';

/**
 * รูปแบบการวางภาพ: layout_mount = 'standee' (ตั้งบนขาตั้ง — ค่าเดิม) หรือ 'wall' (แขวนติดผนัง)
 * layout_height = ความสูงจากพื้นถึงกึ่งกลางภาพ (เมตร) ใช้กับภาพติดผนัง (NULL = ระดับสายตา)
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.string('layout_mount', 10).nullable();
    t.float('layout_height').nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.dropColumn('layout_mount');
    t.dropColumn('layout_height');
  });
}
