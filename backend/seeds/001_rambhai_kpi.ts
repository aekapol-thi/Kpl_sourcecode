import type { Knex } from 'knex';
import { applyRambhaiContent, RAMBHAI_CONTENT_VERSION, RAMBHAI_SLUGS } from '../src/content/rambhai';

/**
 * ข้อมูลเริ่มต้นตอนติดตั้ง: นิทรรศการ "100 ปี สถาปนาบรมราชินี", "ยูเนสโกเทิดพระเกียรติ" และ "สถาบันพระปกเกล้า"
 * เนื้อหาจริงอยู่ที่ src/content/rambhai.ts
 */
export async function seed(knex: Knex): Promise<void> {
  await knex('analytics').del();
  await knex('chat_messages').del();
  await knex('translations').del();
  await knex('tour_routes').del();
  await knex('hotspots').del();
  await knex('exhibits').del();
  await knex('rooms').del();
  await knex('exhibitions').del();

  await applyRambhaiContent(knex);

  if (await knex.schema.hasTable('content_versions')) {
    for (const slug of RAMBHAI_SLUGS) {
      await knex('content_versions').where({ slug }).del();
      await knex('content_versions').insert({ slug, version: RAMBHAI_CONTENT_VERSION, applied_at: new Date() });
    }
  }
}
