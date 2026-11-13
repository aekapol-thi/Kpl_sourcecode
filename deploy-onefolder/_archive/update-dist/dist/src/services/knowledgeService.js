"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OFF_TOPIC_REFUSALS = void 0;
exports.searchKnowledge = searchKnowledge;
exports.searchExhibitsForGrounding = searchExhibitsForGrounding;
const db_1 = require("../config/db");
/**
 * ปรับได้ผ่าน env — ต่างจากเวอร์ชัน PostgreSQL (pg_trgm ให้คะแนน 0-1)
 * MySQL FULLTEXT (natural language mode) ให้คะแนน relevance แบบไม่จำกัดสเกล
 * ขึ้นกับความยาว/ความถี่ของข้อความ ต้อง**ทดสอบและปรับค่านี้จริงหลังใส่ข้อมูลจริงแล้ว**
 * (ลองเริ่มจากค่า default แล้วดู log คะแนนจริงเพื่อปรับ)
 */
const MATCH_THRESHOLD = Number(process.env.KNOWLEDGE_MATCH_THRESHOLD ?? 0.3);
const LANG_COLUMNS = {
    th: { q: 'question_th', a: 'answer_th' },
    en: { q: 'question_en', a: 'answer_en' },
    zh: { q: 'question_zh', a: 'answer_zh' },
};
/**
 * ค้นหา Q&A ที่เกี่ยวข้องด้วย MySQL FULLTEXT (ngram parser) แทน pg_trgm ของ Postgres
 * ngram ตัดเป็นชุดตัวอักษร 2 ตัว ใช้ได้กับภาษาที่ไม่มีช่องว่างระหว่างคำ (ไทย/จีน) โดยไม่ต้อง
 * ตั้งค่าระดับเซิร์ฟเวอร์เพิ่มเติม (shared hosting ทั่วไปแก้ my.cnf ไม่ได้อยู่แล้ว)
 *
 * หมายเหตุ: คอลัมน์ที่ใช้ MATCH() ต้องตรงกับ FULLTEXT index ที่สร้างไว้ใน migration เป๊ะ ๆ
 * (คอลัมน์มาจาก LANG_COLUMNS ที่กำหนดไว้ตายตัวในโค้ด ไม่ใช่ query จาก user จึงปลอดภัยจาก SQL injection)
 */
async function searchKnowledge(query, language, exhibitionId, limit = 4) {
    const { q: qCol, a: aCol } = LANG_COLUMNS[language];
    const rows = await (0, db_1.db)('knowledge_entries')
        .select('id', 'category', db_1.db.raw(`coalesce(??, question_th) as question`, [qCol]), db_1.db.raw(`coalesce(??, answer_th) as answer`, [aCol]), db_1.db.raw(`greatest(
           coalesce(match(??) against (? in natural language mode), 0),
           coalesce(match(keywords) against (? in natural language mode), 0) * 1.1,
           coalesce(match(??) against (? in natural language mode), 0) * 0.6
         ) as score`, [qCol, query, query, aCol, query]))
        .where('is_active', true)
        .andWhere((builder) => builder.whereNull('exhibition_id').orWhere('exhibition_id', exhibitionId ?? null))
        .orderBy('score', 'desc')
        .limit(limit);
    return rows.filter((r) => r.score >= MATCH_THRESHOLD);
}
/** ค้นหาชิ้นงานที่เกี่ยวข้อง (นอกเหนือจากที่ผู้ชมกำลังดูอยู่) เพื่อใช้เป็นข้อมูลอ้างอิงเพิ่มเติม */
async function searchExhibitsForGrounding(query, language, limit = 3) {
    const rows = await (0, db_1.db)('exhibits as e')
        .leftJoin('translations as t', function () {
        this.on('t.entity_id', '=', 'e.id')
            .andOn('t.entity_type', '=', db_1.db.raw('?', ['exhibit']))
            .andOn('t.language', '=', db_1.db.raw('?', [language]));
    })
        .select('e.id', db_1.db.raw(`coalesce(max(case when t.field = 'title' then t.value end), e.title) as title`), db_1.db.raw(`coalesce(max(case when t.field = 'description' then t.value end), e.description) as description`), db_1.db.raw(`greatest(
           coalesce(match(e.title) against (? in natural language mode), 0),
           coalesce(match(e.description) against (? in natural language mode), 0) * 0.6
         ) as score`, [query, query]))
        .groupBy('e.id', 'e.title', 'e.description')
        .orderBy('score', 'desc')
        .limit(limit);
    return rows.filter((r) => r.score >= MATCH_THRESHOLD);
}
/** ปฏิเสธแบบตายตัว — ไม่พึ่งการเชื่อฟังของ AI ล้วน ๆ */
exports.OFF_TOPIC_REFUSALS = {
    th: 'ขอบคุณสำหรับคำถามค่ะ แต่เรื่องนี้อยู่นอกเหนือข้อมูลของนิทรรศการนี้ ลองถามเกี่ยวกับชิ้นงาน ห้องจัดแสดง หรือประวัติศาสตร์ที่เกี่ยวข้องได้เลยค่ะ หรือสอบถามเจ้าหน้าที่เพิ่มเติมได้ค่ะ',
    en: "Thanks for asking — that's outside what I know about this exhibition. Feel free to ask about the exhibits, rooms, or related history, or check with our staff for anything else.",
    zh: '感谢您的提问，不过这超出了本展览的资讯范围。您可以询问关于展品、展厅或相关历史的问题，或向工作人员咨询其他事项。',
};
//# sourceMappingURL=knowledgeService.js.map