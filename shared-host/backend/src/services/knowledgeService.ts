import { db } from '../config/db';
import type { Language } from '../config';
import { logger } from '../config/logger';

/** ตัวคั่นบรรทัดสำหรับรวมข้อความก่อนนับคำ */
const NL = String.fromCharCode(10);

export interface KnowledgeMatch {
  id: string;
  category: string | null;
  question: string;
  answer: string;
  score: number;
}

export interface SourceChunkMatch {
  id: string;
  sourceId: string;
  sourceTitle: string;
  origin: string;
  kind: string;
  content: string;
  score: number;
}

export interface ExhibitMatch {
  id: string;
  title: string;
  description: string | null;
  score: number;
}

/**
 * ปรับได้ผ่าน env — ต่างจากเวอร์ชัน PostgreSQL (pg_trgm ให้คะแนน 0-1)
 * MySQL FULLTEXT (natural language mode) ให้คะแนน relevance แบบไม่จำกัดสเกล
 * ขึ้นกับความยาว/ความถี่ของข้อความ ต้อง**ทดสอบและปรับค่านี้จริงหลังใส่ข้อมูลจริงแล้ว**
 * (ลองเริ่มจากค่า default แล้วดู log คะแนนจริงเพื่อปรับ)
 */
const MATCH_THRESHOLD = Number(process.env.KNOWLEDGE_MATCH_THRESHOLD ?? 0.3);

const LANG_COLUMNS: Record<Language, { q: string; a: string }> = {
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
      'keywords',
      db.raw(
        `greatest(
           coalesce(match(??) against (? in natural language mode), 0),
           coalesce(match(keywords) against (? in natural language mode), 0) * 1.1,
           coalesce(match(??) against (? in natural language mode), 0) * 0.6
         ) as score`,
        [qCol, query, query, aCol, query]
      )
    )
    .where('is_active', true)
    .andWhere((builder) => builder.whereNull('exhibition_id').orWhere('exhibition_id', exhibitionId ?? null))
    .orderBy('score', 'desc')
    // ดึงผู้สมัครกว้าง ๆ ก่อน — ถ้าตัดเหลือแค่ไม่กี่อันดับแรกตามคะแนน FULLTEXT รายการที่ตรงเรื่องจริงอาจถูกตัดทิ้ง
    .limit(Math.max(limit * 5, 15));

  // FULLTEXT แบบ ngram จับคู่ตัวอักษรไทยทั่วไปได้ง่าย — ต้องมีคำสำคัญของคำถามอยู่ในคำถาม/คำตอบ/คีย์เวิร์ดจริง
  const words = contentWords(query);
  return rows
    .map((r: KnowledgeMatch & { keywords?: string | null }) => ({
      ...r,
      coverage: wordCoverage(words, [r.question, r.answer, r.keywords ?? ''].join(NL)),
    }))
    .filter((r: KnowledgeMatch & { coverage: number }) => r.score >= MATCH_THRESHOLD && r.coverage >= MIN_COVERAGE)
    .sort((a: { coverage: number; score: number }, b: { coverage: number; score: number }) => b.coverage - a.coverage || b.score - a.score)
    .slice(0, limit);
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
      db.raw(`coalesce(max(case when t.field = 'title' then t.value end), e.title) as title`),
      db.raw(
        `coalesce(max(case when t.field = 'description' then t.value end), e.description) as description`
      ),
      db.raw(
        `greatest(
           coalesce(match(e.title) against (? in natural language mode), 0),
           coalesce(match(e.description) against (? in natural language mode), 0) * 0.6
         ) as score`,
        [query, query]
      )
    )
    .groupBy('e.id', 'e.title', 'e.description')
    .orderBy('score', 'desc')
    .limit(Math.max(limit * 5, 15));

  const words = contentWords(query);
  return rows
    .map((r: ExhibitMatch) => ({ ...r, coverage: wordCoverage(words, [r.title, r.description ?? ''].join(NL)) }))
    .filter((r: ExhibitMatch & { coverage: number }) => r.score >= MATCH_THRESHOLD && r.coverage >= MIN_COVERAGE)
    .sort((a: { coverage: number; score: number }, b: { coverage: number; score: number }) => b.coverage - a.coverage || b.score - a.score)
    .slice(0, limit);
}

/**
 * คะแนนขั้นต่ำของช่วงเนื้อหาจากแหล่งความรู้ (ลิงก์/ไฟล์/โฟลเดอร์)
 * ช่วงเนื้อหายาวกว่าคำถาม Q&A มาก คะแนน FULLTEXT จึงอยู่คนละสเกล — ปรับได้ด้วย env
 */
const CHUNK_THRESHOLD = Number(process.env.KNOWLEDGE_CHUNK_THRESHOLD ?? 0.3);

const STOP_WORDS = new Set(
  (
    // ไทย: คำถาม/คำช่วย/คำเชื่อมที่พบได้ในทุกเรื่อง ไม่บอกว่าถามเรื่องอะไร
    'ของ ที่ เป็น มี ได้ ใน และ หรือ จะ แล้ว ให้ กับ จาก ไป มา อะไร ใคร ไหม หรือไม่ หรือเปล่า อย่างไร ยังไง ' +
      'เท่าไร เท่าไหร่ ที่ไหน ไหน วัน วันนี้ นี้ นั้น โน้น ครับ ค่ะ คะ นะ หน่อย บ้าง คือ ด้วย ช่วย บอก เล่า ถาม ' +
      'อยาก ทราบ สอบถาม ขอ เคย กำลัง อยู่ แห่ง นี่ นั่น ซึ่ง โดย เพื่อ แต่ ก็ ยัง ถึง ต้อง ควร อาจ คง ' +
      // อังกฤษ
      'the a an of to in on at is are was were be been do does did what which who whom when where why how can ' +
      'could would should will shall may might and or for with from about this that these those it its you your ' +
      'me my we our they their there here tell please know any some more most very'
  ).split(/\s+/)
);

let thaiSegmenter: Intl.Segmenter | null | undefined;
function segmenter(): Intl.Segmenter | null {
  if (thaiSegmenter === undefined) {
    try {
      thaiSegmenter = new Intl.Segmenter('th', { granularity: 'word' });
    } catch {
      thaiSegmenter = null; // Node ที่ไม่มี ICU เต็ม — ใช้วิธีสำรอง (ตัดตามช่องว่าง)
    }
  }
  return thaiSegmenter;
}

/** คำสำคัญในคำถาม (ตัดคำไทย/จีนด้วย ICU แล้วทิ้งคำช่วยและคำที่สั้นเกินไป) */
export function contentWords(query: string): string[] {
  const seg = segmenter();
  const raw = seg
    ? [...seg.segment(query)].filter((x) => x.isWordLike).map((x) => x.segment)
    : query.split(/[\s,.;:!?()"'“”‘’、。，！？]+/);
  const words = raw
    .map((w) => w.toLowerCase())
    .filter((w) => {
      if (STOP_WORDS.has(w)) return false;
      const isCjk = /[㐀-鿿]/.test(w);
      if (isCjk) return w.length >= 1 && !/^[的了吗呢吧啊是在有和与]$/.test(w);
      if (/^[a-z0-9]+$/.test(w)) return w.length >= 3 || /\d/.test(w);
      return w.length >= 2;
    });
  return [...new Set(words)];
}

/**
 * สัดส่วนคำสำคัญของคำถามที่ปรากฏในเนื้อหาจริง (0–1)
 * ใช้ตัดผลที่ FULLTEXT (ngram) ให้คะแนนสูงจากการจับคู่ตัวอักษรไทยทั่วไป เช่น "นี้" "การ" โดยไม่เกี่ยวกับเรื่องที่ถาม
 */
export function wordCoverage(words: string[], content: string): number {
  if (!words.length) return 0;
  const text = content.toLowerCase();
  return words.filter((w) => text.includes(w)).length / words.length;
}

/** ต้องมีคำสำคัญอย่างน้อยครึ่งหนึ่งอยู่ในเนื้อหา ถึงจะถือว่าเกี่ยวข้อง */
const MIN_COVERAGE = Number(process.env.KNOWLEDGE_MIN_COVERAGE ?? 0.5);

/** ค้นช่วงเนื้อหาที่เกี่ยวข้องจากแหล่งความรู้ที่เปิดใช้งานอยู่ */
export async function searchSourceChunks(
  query: string,
  exhibitionId?: string,
  limit = 4
): Promise<SourceChunkMatch[]> {
  // แยกคำภาษาอังกฤษ/ตัวเลข ออกจากข้อความภาษาไทย/จีน แล้วให้คะแนนคนละแบบ
  //  - คำอังกฤษ: BOOLEAN MODE (ngram ต้องเจอทั้งคำ) — natural mode ของ ngram จับคู่ตัวอักษร 2 ตัว
  //    ทำให้ "purple" ไปตรงกับเอกสารที่ไม่เกี่ยวข้องได้
  //  - ภาษาไทย/จีน (ไม่มีช่องว่างระหว่างคำ): NATURAL MODE ให้คะแนนตามความใกล้เคียง
  const latin = [...new Set((query.match(/[A-Za-z0-9]{2,}/g) ?? []).map((w) => w.toLowerCase()))].slice(0, 12);
  const other = query.replace(/[A-Za-z0-9]+/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!latin.length && !other) return [];

  const parts: string[] = [];
  const bindings: string[] = [];
  if (latin.length) {
    parts.push('match(c.content) against (? in boolean mode) * 1.5');
    bindings.push(latin.join(' '));
  }
  if (other) {
    parts.push('match(c.content) against (? in natural language mode)');
    bindings.push(other);
  }
  const scoreSql = parts.join(' + ');

  const rows = await db('knowledge_chunks as c')
    .join('knowledge_sources as s', 's.id', 'c.source_id')
    .select(
      'c.id',
      'c.source_id as sourceId',
      's.title as sourceTitle',
      's.origin',
      's.kind',
      'c.content',
      db.raw(`(${scoreSql}) as score`, bindings)
    )
    .where('s.is_active', true)
    .andWhere('s.status', 'ready')
    .andWhere((b) => b.whereNull('c.exhibition_id').orWhere('c.exhibition_id', exhibitionId ?? null))
    .orderBy('score', 'desc')
    .limit(Math.max(limit * 4, 12));

  const words = contentWords(query);
  return rows
    .map((r: SourceChunkMatch) => ({ ...r, score: Number(r.score), coverage: wordCoverage(words, r.content) }))
    .filter((r: SourceChunkMatch & { coverage: number }) => r.score >= CHUNK_THRESHOLD && r.coverage >= MIN_COVERAGE)
    // เรียงตามสัดส่วนคำที่ตรงก่อน แล้วค่อยดูคะแนน FULLTEXT
    .sort((a: any, b: any) => b.coverage - a.coverage || b.score - a.score)
    .slice(0, limit);
}

/**
 * เรียกค้นแบบปลอดภัย — ถ้าค้นแบบใดผิดพลาด (เช่น index ยังไม่ถูกสร้าง) ให้ถือว่าไม่พบ
 * แทนที่จะทำให้แชททั้งระบบตอบ error
 */
export async function safeSearch<T>(name: string, run: () => Promise<T[]>): Promise<T[]> {
  try {
    return await run();
  } catch (err) {
    logger.warn(`Knowledge search "${name}" failed: ${(err as Error).message.slice(0, 300)}`);
    return [];
  }
}

/** ปฏิเสธแบบตายตัว — ไม่พึ่งการเชื่อฟังของ AI ล้วน ๆ */
export const OFF_TOPIC_REFUSALS: Record<Language, string> = {
  th: 'ขอบคุณสำหรับคำถามค่ะ แต่เรื่องนี้อยู่นอกเหนือข้อมูลของนิทรรศการนี้ ลองถามเกี่ยวกับชิ้นงาน ห้องจัดแสดง หรือประวัติศาสตร์ที่เกี่ยวข้องได้เลยค่ะ หรือสอบถามเจ้าหน้าที่เพิ่มเติมได้ค่ะ',
  en: "Thanks for asking — that's outside what I know about this exhibition. Feel free to ask about the exhibits, rooms, or related history, or check with our staff for anything else.",
  zh: '感谢您的提问，不过这超出了本展览的资讯范围。您可以询问关于展品、展厅或相关历史的问题，或向工作人员咨询其他事项。',
};
