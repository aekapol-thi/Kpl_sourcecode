import type { Knex } from 'knex';

/**
 * แก้บั๊ก: knowledgeService ค้นด้วย MATCH(answer_th/en/zh) แต่ migration แรกสร้าง FULLTEXT ไว้แค่คอลัมน์คำถาม
 * MySQL จึงตอบ "Can't find FULLTEXT index matching the column list" และแชทล่มทุกข้อความ
 */
const INDEXES: [string, string][] = [
  ['knowledge_answer_th_ft', 'answer_th'],
  ['knowledge_answer_en_ft', 'answer_en'],
  ['knowledge_answer_zh_ft', 'answer_zh'],
];

async function hasIndex(knex: Knex, table: string, name: string): Promise<boolean> {
  const [rows] = await knex.raw('show index from ?? where Key_name = ?', [table, name]);
  return (rows as unknown[]).length > 0;
}

export async function up(knex: Knex): Promise<void> {
  for (const [name, column] of INDEXES) {
    if (await hasIndex(knex, 'knowledge_entries', name)) continue;
    try {
      await knex.raw('alter table ?? add fulltext index ?? (??) with parser ngram', ['knowledge_entries', name, column]);
    } catch {
      // MariaDB ไม่มี ngram parser
      await knex.raw('alter table ?? add fulltext index ?? (??)', ['knowledge_entries', name, column]);
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const [name] of INDEXES) {
    if (await hasIndex(knex, 'knowledge_entries', name)) {
      await knex.raw('alter table ?? drop index ??', ['knowledge_entries', name]);
    }
  }
}
