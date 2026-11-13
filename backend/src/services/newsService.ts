import { db } from '../config/db';

/** แปลงแถวในฐานข้อมูลเป็นรูปแบบสามภาษา { th, en, zh } ที่ฟรอนต์เอนด์ใช้ (ภาษาที่ว่างจะ fallback เป็นไทยฝั่ง client) */
const l3 = (row: Record<string, any>, field: string) => ({
  th: row[`${field}_th`] ?? '',
  en: row[`${field}_en`] ?? '',
  zh: row[`${field}_zh`] ?? '',
});

const present = (r: Record<string, any>) => ({
  id: r.slug,
  category: r.category,
  title: l3(r, 'title'),
  summary: l3(r, 'summary'),
  body: l3(r, 'body'),
  image_url: r.image_url,
  published_at: r.published_at,
});

export async function listNews(limit = 50) {
  const rows = await db('news')
    .where('is_published', true)
    .andWhere('published_at', '<=', db.fn.now())
    .orderBy('published_at', 'desc')
    .limit(limit);
  return rows.map(present);
}
