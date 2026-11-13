import type { Knex } from 'knex';

/**
 * แหล่งความรู้สำหรับ AI Chat (ลิงก์เว็บไซต์ / ไฟล์ที่อัปโหลด / ไฟล์ในโฟลเดอร์ knowledge-sources บนเซิร์ฟเวอร์)
 * เนื้อหาถูกตัดเป็นช่วง ๆ (chunk) แล้วค้นด้วย FULLTEXT เพื่อส่งให้ AI เป็นข้อมูลอ้างอิง
 */
async function addFulltextNgram(knex: Knex, table: string, indexName: string, column: string): Promise<void> {
  try {
    await knex.raw(`alter table ?? add fulltext index ?? (??) with parser ngram`, [table, indexName, column]);
  } catch (err) {
    // MariaDB ไม่รองรับ ngram parser — ใช้ FULLTEXT ธรรมดาแทน (ค้นไทย/จีนแม่นน้อยลง)
    console.warn(`[migration] ngram index "${indexName}" ไม่สำเร็จ (${(err as Error).message}) — ใช้ FULLTEXT ธรรมดาแทน`);
    await knex.raw(`alter table ?? add fulltext index ?? (??)`, [table, indexName, column]);
  }
}

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('knowledge_sources', (t) => {
    t.uuid('id').primary();
    // NULL = ใช้กับทุกนิทรรศการ
    t.uuid('exhibition_id').references('id').inTable('exhibitions').onDelete('CASCADE');
    t.string('kind', 16).notNullable(); // url | file | folder
    t.string('title', 255).notNullable();
    t.string('origin', 1024).notNullable(); // URL หรือชื่อไฟล์
    t.integer('file_size');
    t.string('checksum', 64); // ใช้ตรวจว่าไฟล์ในโฟลเดอร์เปลี่ยนหรือยัง
    t.string('status', 16).notNullable().defaultTo('ready'); // ready | error
    t.text('error');
    t.integer('char_count').notNullable().defaultTo(0);
    t.integer('chunk_count').notNullable().defaultTo(0);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamps(true, true);
  });
  await knex.schema.raw('create index knowledge_sources_kind_idx on knowledge_sources (kind)');

  await knex.schema.createTable('knowledge_chunks', (t) => {
    t.uuid('id').primary();
    t.uuid('source_id').notNullable().references('id').inTable('knowledge_sources').onDelete('CASCADE');
    t.uuid('exhibition_id'); // คัดลอกจาก source เพื่อกรองเร็วขึ้น
    t.integer('position').notNullable();
    t.text('content').notNullable();
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.schema.raw('create index knowledge_chunks_source_idx on knowledge_chunks (source_id, position)');
  await addFulltextNgram(knex, 'knowledge_chunks', 'knowledge_chunks_content_ft', 'content');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('knowledge_chunks');
  await knex.schema.dropTableIfExists('knowledge_sources');
}
