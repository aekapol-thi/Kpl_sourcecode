import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    // ลิงก์ YouTube (หรือวิดีโออื่นที่ embed ได้) — เล่นอัตโนมัติในแผงข้อมูลชิ้นงานเมื่อมีค่านี้
    t.string('video_url', 512);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('exhibits', (t) => {
    t.dropColumn('video_url');
  });
}
