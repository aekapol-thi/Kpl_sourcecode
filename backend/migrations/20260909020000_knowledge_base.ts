import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // pg_trgm ใช้จับคล้ายข้อความแบบ fuzzy — ทำงานได้กับภาษาไทย/จีนด้วย (ต่างจาก full-text search มาตรฐานที่ปรับแต่งไว้สำหรับอังกฤษ)
  await knex.raw('create extension if not exists "pg_trgm"');

  await knex.schema.createTable('knowledge_entries', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    // null = ใช้ได้กับทุกนิทรรศการ (ความรู้ทั่วไปของสถาบัน)
    t.uuid('exhibition_id').references('id').inTable('exhibitions').onDelete('CASCADE');
    t.string('category', 120);

    t.text('question_th').notNullable();
    t.text('answer_th').notNullable();
    t.text('question_en');
    t.text('answer_en');
    t.text('question_zh');
    t.text('answer_zh');

    // คำสำคัญคั่นด้วยจุลภาค ช่วยจับคู่คำถามที่ใช้คำต่างจากคำถามต้นแบบ
    t.text('keywords');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamps(true, true);

    // กันข้อมูลซ้ำตอน import ซ้ำ — อัปเดตทับแทนการสร้างแถวใหม่
    t.unique(['exhibition_id', 'question_th']);
  });

  // GIN index แบบ trigram สำหรับคอลัมน์ที่ใช้ค้นหา
  await knex.schema.raw(
    'create index knowledge_question_th_trgm_idx on knowledge_entries using gin (question_th gin_trgm_ops)'
  );
  await knex.schema.raw(
    'create index knowledge_question_en_trgm_idx on knowledge_entries using gin (question_en gin_trgm_ops)'
  );
  await knex.schema.raw(
    'create index knowledge_question_zh_trgm_idx on knowledge_entries using gin (question_zh gin_trgm_ops)'
  );
  await knex.schema.raw(
    'create index knowledge_keywords_trgm_idx on knowledge_entries using gin (keywords gin_trgm_ops)'
  );
  await knex.schema.raw('create index knowledge_active_idx on knowledge_entries (is_active)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('knowledge_entries');
}
