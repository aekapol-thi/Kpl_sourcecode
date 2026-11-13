"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * เวอร์ชัน MySQL: ใช้ FULLTEXT index แบบ ngram parser แทน pg_trgm ของ Postgres
 * ngram parser ตัดคำเป็นชุดตัวอักษรความยาว 2 (ngram_token_size ค่าเริ่มต้นของ MySQL คือ 2)
 * ใช้ได้กับภาษาที่ไม่มีช่องว่างระหว่างคำอย่างไทย/จีน โดยไม่ต้องตั้งค่าระดับเซิร์ฟเวอร์เพิ่มเติม
 *
 * ⚠️ ข้อควรระวังสำคัญ: MariaDB (ที่ shared hosting ไทยหลายเจ้าใช้แทน MySQL แท้) **ไม่รองรับ**
 * ngram parser — ถ้าสร้าง index แบบนี้ไม่ผ่าน จะ fallback ไปสร้าง FULLTEXT index แบบธรรมดา
 * (ตัดคำตามช่องว่าง) แทนอัตโนมัติ ซึ่งจะค้นหาภาษาไทย/จีนได้แย่กว่ามาก (อังกฤษยังพอใช้ได้)
 * ให้เช็คกับผู้ให้บริการ host ว่าเป็น MySQL แท้ (5.7.6+/8.0) หรือ MariaDB ก่อน deploy จริง
 */
/** พยายามสร้าง FULLTEXT + ngram parser ก่อน ถ้าฐานข้อมูลไม่รองรับ (เช่น MariaDB) ให้ fallback เป็น FULLTEXT ธรรมดา */
async function addFulltextNgram(knex, table, indexName, column) {
    try {
        await knex.raw(`alter table ?? add fulltext index ?? (??) with parser ngram`, [
            table,
            indexName,
            column,
        ]);
    }
    catch (err) {
        console.warn(`[migration] สร้าง FULLTEXT ngram index "${indexName}" ไม่สำเร็จ (${err.message}) ` +
            `— fallback เป็น FULLTEXT ธรรมดาแทน (ค้นหาไทย/จีนจะแม่นน้อยลง — น่าจะเป็นเพราะฐานข้อมูลเป็น MariaDB)`);
        await knex.raw(`alter table ?? add fulltext index ?? (??)`, [table, indexName, column]);
    }
}
async function up(knex) {
    await knex.schema.createTable('knowledge_entries', (t) => {
        t.uuid('id').primary();
        t.uuid('exhibition_id').references('id').inTable('exhibitions').onDelete('CASCADE');
        t.string('category', 120);
        t.text('question_th').notNullable();
        t.text('answer_th').notNullable();
        t.text('question_en');
        t.text('answer_en');
        t.text('question_zh');
        t.text('answer_zh');
        t.text('keywords');
        t.boolean('is_active').notNullable().defaultTo(true);
        t.timestamps(true, true);
        // exhibition_id เป็น NULL ได้ (ความรู้ทั่วไป) จึงทำ unique index ผ่าน raw กันปัญหา MySQL นับ NULL ไม่ซ้ำ
    });
    await knex.schema.raw('create unique index knowledge_exhibition_question_idx on knowledge_entries (exhibition_id, question_th(255))');
    await knex.schema.raw('create index knowledge_active_idx on knowledge_entries (is_active)');
    // FULLTEXT ngram index สำหรับค้นหาแบบ fuzzy ทุกภาษา (ใช้กับ MATCH...AGAINST ใน knowledgeService)
    await addFulltextNgram(knex, 'knowledge_entries', 'knowledge_question_th_ft', 'question_th');
    await addFulltextNgram(knex, 'knowledge_entries', 'knowledge_question_en_ft', 'question_en');
    await addFulltextNgram(knex, 'knowledge_entries', 'knowledge_question_zh_ft', 'question_zh');
    await addFulltextNgram(knex, 'knowledge_entries', 'knowledge_keywords_ft', 'keywords');
    // FULLTEXT สำหรับค้นหาชิ้นงานที่เกี่ยวข้อง (ใช้ประกอบ grounding เดียวกับ Postgres เวอร์ชัน)
    await addFulltextNgram(knex, 'exhibits', 'exhibits_title_ft', 'title');
    await addFulltextNgram(knex, 'exhibits', 'exhibits_description_ft', 'description');
}
async function down(knex) {
    await knex.schema.raw('alter table exhibits drop index exhibits_title_ft');
    await knex.schema.raw('alter table exhibits drop index exhibits_description_ft');
    await knex.schema.dropTableIfExists('knowledge_entries');
}
//# sourceMappingURL=20260909020000_knowledge_base.js.map