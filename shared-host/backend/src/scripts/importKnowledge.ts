/**
 * นำเข้า Knowledge Base จากไฟล์ CSV/Excel
 *
 * วิธีใช้:
 *   npm run import:knowledge -- ./knowledge/knowledge-template.csv
 *
 * รูปแบบไฟล์ CSV (แก้ไขได้ใน Excel/Google Sheets แล้ว export เป็น CSV UTF-8):
 *   category, exhibition_slug, question_th, answer_th, question_en, answer_en,
 *   question_zh, answer_zh, keywords
 *
 * - category, exhibition_slug, keywords เว้นว่างได้
 * - exhibition_slug เว้นว่าง = ใช้ได้กับทุกนิทรรศการ (ความรู้ทั่วไป)
 * - question_th, answer_th จำเป็นต้องมี (ภาษาอื่นเว้นว่างได้ ระบบจะ fallback ไปใช้ไทยแทน)
 * - รันซ้ำได้ปลอดภัย: แถวที่มี exhibition_slug + question_th ตรงกับที่มีอยู่แล้วจะถูกอัปเดตทับ
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { db } from '../config/db';
import { logger } from '../config/logger';
import { newId } from '../utils/id';

interface Row {
  category?: string;
  exhibition_slug?: string;
  question_th: string;
  answer_th: string;
  question_en?: string;
  answer_en?: string;
  question_zh?: string;
  answer_zh?: string;
  keywords?: string;
}

async function resolveExhibitionId(slug?: string): Promise<string | null> {
  if (!slug?.trim()) return null;
  const row = await db('exhibitions').select('id').where('slug', slug.trim()).first();
  if (!row) {
    logger.warn(`ไม่พบนิทรรศการ slug "${slug}" — ข้ามการผูกกับนิทรรศการ (จะถือเป็นความรู้ทั่วไปแทน)`);
    return null;
  }
  return row.id;
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('กรุณาระบุ path ไฟล์ CSV เช่น: npm run import:knowledge -- ./knowledge/my-data.csv');
    process.exit(1);
  }

  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    console.error(`ไม่พบไฟล์: ${resolved}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(resolved, 'utf8');
  const rows: Row[] = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const [i, row] of rows.entries()) {
    const lineNo = i + 2; // +1 header, +1 1-indexed

    if (!row.question_th?.trim() || !row.answer_th?.trim()) {
      logger.warn(`บรรทัด ${lineNo}: ข้าม — ต้องมี question_th และ answer_th`);
      skipped++;
      continue;
    }

    const exhibitionId = await resolveExhibitionId(row.exhibition_slug);

    const payload = {
      exhibition_id: exhibitionId,
      category: row.category?.trim() || null,
      question_th: row.question_th.trim(),
      answer_th: row.answer_th.trim(),
      question_en: row.question_en?.trim() || null,
      answer_en: row.answer_en?.trim() || null,
      question_zh: row.question_zh?.trim() || null,
      answer_zh: row.answer_zh?.trim() || null,
      keywords: row.keywords?.trim() || null,
      is_active: true,
    };

    // .where({ exhibition_id: null }) ไม่ match แถวที่เป็น NULL จริงในบาง dialect/เวอร์ชัน
    // (SQL: col = NULL เป็น false เสมอ) ต้องใช้ whereNull ชัดเจนเมื่อไม่มี exhibitionId
    const existing = await db('knowledge_entries')
      .select('id')
      .where('question_th', payload.question_th)
      .modify((qb) => {
        if (exhibitionId) qb.where('exhibition_id', exhibitionId);
        else qb.whereNull('exhibition_id');
      })
      .first();

    if (existing) {
      await db('knowledge_entries').where('id', existing.id).update({
        ...payload,
        updated_at: db.fn.now(),
      });
      updated++;
    } else {
      await db('knowledge_entries').insert({ id: newId(), ...payload });
      inserted++;
    }
  }

  console.log(`นำเข้าเสร็จสิ้น: เพิ่มใหม่ ${inserted} รายการ, อัปเดต ${updated} รายการ, ข้าม ${skipped} รายการ`);
  await db.destroy();
}

main().catch((err) => {
  console.error('นำเข้าล้มเหลว:', err);
  process.exit(1);
});
