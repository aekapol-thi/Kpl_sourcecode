import { db } from '../config/db';
import type { Language } from '../config';

export interface KnowledgeMatch {
  id: string;
  category: string | null;
  question: string;
  answer: string;
  score: number;
}

export interface ExhibitMatch {
  id: string;
  title: string;
  description: string | null;
  score: number;
}

/** ปรับได้ผ่าน env — ยิ่งต่ำยิ่งจับคู่ง่าย (แต่เสี่ยงจับผิดเรื่องมากขึ้น) */
const MATCH_THRESHOLD = Number(process.env.KNOWLEDGE_MATCH_THRESHOLD ?? 0.12);

const LANG_COLUMNS: Record<Language, { q: string; a: string }> = {
  th: { q: 'question_th', a: 'answer_th' },
  en: { q: 'question_en', a: 'answer_en' },
  zh: { q: 'question_zh', a: 'answer_zh' },
};

/**
 * ค้นหา Q&A ที่เกี่ยวข้องกับคำถามผู้เข้าชม ด้วย pg_trgm similarity
 * (fuzzy matching ระดับตัวอักษร ใช้ได้ทั้งไทย/อังกฤษ/จีน ไม่ต้องพึ่ง full-text search ต่อภาษา)
 *
 * ถ้าไม่มีคำแปลของภาษานั้น จะ fallback ไปใช้แถวภาษาไทยแทนไม่ให้เกิดผลลัพธ์ว่างเปล่า
 */
export async function searchKnowledge(
  query: string,
  language: Language,
  exhibitionId?: string,
  limit = 4
): Promise<KnowledgeMatch[]> {
  const { q: qCol, a: aCol } = LANG_COLUMNS[language];

  const rows = await db('knowledge_entries')
    .select(
      'id',
      'category',
      db.raw(`coalesce(??, question_th) as question`, [qCol]),
      db.raw(`coalesce(??, answer_th) as answer`, [aCol]),
      db.raw(
        `greatest(
           similarity(coalesce(??, question_th), ?),
           similarity(coalesce(keywords, ''), ?) * 1.1,
           similarity(coalesce(??, answer_th), ?) * 0.6
         ) as score`,
        [qCol, query, query, aCol, query]
      )
    )
    .where('is_active', true)
    .andWhere((builder) => builder.whereNull('exhibition_id').orWhere('exhibition_id', exhibitionId ?? null))
    .orderBy('score', 'desc')
    .limit(limit);

  return rows.filter((r: KnowledgeMatch) => r.score >= MATCH_THRESHOLD);
}

/** ค้นหาชิ้นงานที่เกี่ยวข้อง (นอกเหนือจากที่ผู้ชมกำลังดูอยู่) เพื่อใช้เป็นข้อมูลอ้างอิงเพิ่มเติม */
export async function searchExhibitsForGrounding(
  query: string,
  language: Language,
  limit = 3
): Promise<ExhibitMatch[]> {
  const rows = await db('exhibits as e')
    .leftJoin('translations as t', function () {
      this.on('t.entity_id', '=', 'e.id')
        .andOn('t.entity_type', '=', db.raw('?', ['exhibit']))
        .andOn('t.language', '=', db.raw('?', [language]));
    })
    .select(
      'e.id',
      db.raw(`coalesce(max(t.value) filter (where t.field = 'title'), e.title) as title`),
      db.raw(`coalesce(max(t.value) filter (where t.field = 'description'), e.description) as description`),
      db.raw(
        `greatest(similarity(e.title, ?), similarity(coalesce(e.description, ''), ?) * 0.6) as score`,
        [query, query]
      )
    )
    .groupBy('e.id', 'e.title', 'e.description')
    .orderBy('score', 'desc')
    .limit(limit);

  return rows.filter((r: ExhibitMatch) => r.score >= MATCH_THRESHOLD);
}

/** ปฏิเสธแบบตายตัว — ไม่พึ่งการเชื่อฟังของ AI ล้วน ๆ */
export const OFF_TOPIC_REFUSALS: Record<Language, string> = {
  th: 'ขอบคุณสำหรับคำถามค่ะ แต่เรื่องนี้อยู่นอกเหนือข้อมูลของนิทรรศการนี้ ลองถามเกี่ยวกับชิ้นงาน ห้องจัดแสดง หรือประวัติศาสตร์ที่เกี่ยวข้องได้เลยค่ะ หรือสอบถามเจ้าหน้าที่เพิ่มเติมได้ค่ะ',
  en: "Thanks for asking — that's outside what I know about this exhibition. Feel free to ask about the exhibits, rooms, or related history, or check with our staff for anything else.",
  zh: '感谢您的提问，不过这超出了本展览的资讯范围。您可以询问关于展品、展厅或相关历史的问题，或向工作人员咨询其他事项。',
};
