"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * แก้บั๊ก: knowledgeService ค้นด้วย MATCH(answer_th/en/zh) แต่ migration แรกสร้าง FULLTEXT ไว้แค่คอลัมน์คำถาม
 * MySQL จึงตอบ "Can't find FULLTEXT index matching the column list" และแชทล่มทุกข้อความ
 */
const INDEXES = [
    ['knowledge_answer_th_ft', 'answer_th'],
    ['knowledge_answer_en_ft', 'answer_en'],
    ['knowledge_answer_zh_ft', 'answer_zh'],
];
async function hasIndex(knex, table, name) {
    const [rows] = await knex.raw('show index from ?? where Key_name = ?', [table, name]);
    return rows.length > 0;
}
async function up(knex) {
    for (const [name, column] of INDEXES) {
        if (await hasIndex(knex, 'knowledge_entries', name))
            continue;
        try {
            await knex.raw('alter table ?? add fulltext index ?? (??) with parser ngram', ['knowledge_entries', name, column]);
        }
        catch {
            // MariaDB ไม่มี ngram parser
            await knex.raw('alter table ?? add fulltext index ?? (??)', ['knowledge_entries', name, column]);
        }
    }
}
async function down(knex) {
    for (const [name] of INDEXES) {
        if (await hasIndex(knex, 'knowledge_entries', name)) {
            await knex.raw('alter table ?? drop index ??', ['knowledge_entries', name]);
        }
    }
}
//# sourceMappingURL=20261009120000_knowledge_answer_fulltext.js.map