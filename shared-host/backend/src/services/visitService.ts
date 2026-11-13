import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/db';

/**
 * นับผู้เข้าชมเว็บไซต์
 *  - "ผู้เข้าชม" = เบราว์เซอร์ที่ไม่ซ้ำกันต่อวัน (visitor_id สุ่มเก็บในเครื่องผู้ชม) — เปิดกี่หน้าในวันเดียวกันนับเป็น 1 คน
 *  - "การเปิดหน้า" = จำนวนครั้งที่เปิดหน้าแรก/นิทรรศการ นับทุกครั้ง
 *  - วันตัดที่เที่ยงคืนเวลาไทย (Asia/Bangkok)
 *  - ยอดที่แสดง = ยอดจริงที่นับได้ + ค่าปรับของผู้ดูแล (adjustment) — ปรับขึ้น/ลงได้จาก Admin Portal
 */

const TZ = 'Asia/Bangkok';

/** วันที่ปัจจุบันเป็น YYYY-MM-DD ตามเวลาไทย (offset วัน ใช้ย้อนหลัง) */
export function bangkokDay(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

const BOT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http|java\/|facebookexternalhit|preview/i;
export const isBot = (ua: string | undefined) => !ua || BOT_RE.test(ua);

const deviceOf = (ua: string) => (/mobile|android|iphone|ipad|ipod/i.test(ua) ? 'mobile' : 'desktop');

/** หน้าที่นับเป็นการเปิดหน้า (หน้าแรก และหน้านิทรรศการ) — ไม่นับ /admin /install */
export function normalizePage(path: string): string | null {
  const p = path.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  if (p === '/') return '/';
  return /^\/exhibition\/[a-zA-Z0-9_-]{1,100}$/.test(p) ? p : null;
}

// ---------------------------------------------------------------------------
// ค่าตั้งค่า (เก็บในตาราง app_settings)

const KEY_ADJ = 'visitors.adjustment';
const KEY_PUBLIC = 'visitors.show_public';

async function getSetting(key: string): Promise<string | undefined> {
  try {
    const row = await db('app_settings').where({ key }).first('value');
    return row?.value ?? undefined;
  } catch {
    return undefined;
  }
}
async function setSetting(key: string, value: string) {
  await db('app_settings').where({ key }).del();
  await db('app_settings').insert({ key, value, updated_at: new Date() });
}

export const getAdjustment = async () => Number(await getSetting(KEY_ADJ)) || 0;
export const getShowPublic = async () => (await getSetting(KEY_PUBLIC)) !== 'false'; // เริ่มต้น: แสดง
export const setShowPublic = (v: boolean) => setSetting(KEY_PUBLIC, String(v));

// ---------------------------------------------------------------------------
// บันทึกการเข้าชม

export interface HitInput {
  visitorId: string;
  path: string;
  lang?: string;
  userAgent?: string;
}

export async function recordHit(input: HitInput): Promise<{ counted: boolean; newVisitor: boolean }> {
  if (isBot(input.userAgent)) return { counted: false, newVisitor: false };

  const day = bangkokDay();
  const page = normalizePage(input.path);
  const lang = ['th', 'en', 'zh'].includes(input.lang ?? '') ? input.lang! : null;
  const device = deviceOf(input.userAgent ?? '');

  let newVisitor = false;
  await db.transaction(async (trx) => {
    // insert ignore: ถ้าวันนี้นับ visitor_id นี้แล้ว affectedRows = 0
    const [res] = await trx.raw('insert ignore into visit_seen (visitor_id, day, lang, device) values (?, ?, ?, ?)', [
      input.visitorId,
      day,
      lang,
      device,
    ]);
    newVisitor = Number((res as { affectedRows?: number }).affectedRows ?? 0) > 0;

    await trx.raw(
      'insert into visit_daily (day, visitors, page_views) values (?, ?, ?) ' +
        'on duplicate key update visitors = visitors + values(visitors), page_views = page_views + values(page_views)',
      [day, newVisitor ? 1 : 0, page ? 1 : 0]
    );
    if (page) {
      await trx.raw(
        'insert into visit_page_daily (day, page, views) values (?, ?, 1) on duplicate key update views = views + 1',
        [day, page]
      );
    }
  });
  // มีผู้ชมใหม่ → ตัวเลขที่แคชไว้เก่าแล้ว
  if (newVisitor) clearPublicCache();
  return { counted: true, newVisitor };
}

// ---------------------------------------------------------------------------
// สรุปสำหรับแสดงผล

const sum = (rows: { visitors: number; page_views: number }[]) =>
  rows.reduce((a, r) => ({ visitors: a.visitors + Number(r.visitors), page_views: a.page_views + Number(r.page_views) }), {
    visitors: 0,
    page_views: 0,
  });

async function realTotals() {
  const [r] = await db('visit_daily').sum({ visitors: 'visitors', page_views: 'page_views' });
  return { visitors: Number(r?.visitors ?? 0), page_views: Number(r?.page_views ?? 0) };
}

let publicCache: { at: number; value: { enabled: boolean; total: number } } | null = null;

/** ตัวเลขสำหรับหน้าเว็บสาธารณะ (แคช 30 วินาที) */
export async function publicSummary() {
  if (publicCache && Date.now() - publicCache.at < 30_000) return publicCache.value;
  const [enabled, real, adj] = await Promise.all([getShowPublic(), realTotals(), getAdjustment()]);
  const value = { enabled, total: Math.max(0, real.visitors + adj) };
  publicCache = { at: Date.now(), value };
  return value;
}
export const clearPublicCache = () => {
  publicCache = null;
};

export async function adminSummary(days: number) {
  const range = Math.min(365, Math.max(7, Math.round(days) || 30));
  const from = bangkokDay(-(range - 1));
  const today = bangkokDay();

  const [real, adj, showPublic, dailyRows, pages, langs, devices, history] = await Promise.all([
    realTotals(),
    getAdjustment(),
    getShowPublic(),
    db('visit_daily').where('day', '>=', from).orderBy('day'),
    db('visit_page_daily')
      .where('day', '>=', from)
      .groupBy('page')
      .select('page')
      .sum({ views: 'views' })
      .orderBy('views', 'desc')
      .limit(12),
    db('visit_seen').where('day', '>=', from).groupBy('lang').select('lang').count({ n: '*' }),
    db('visit_seen').where('day', '>=', from).groupBy('device').select('device').count({ n: '*' }),
    db('visit_adjustments').orderBy('created_at', 'desc').limit(20),
  ]);

  // เติมวันที่ไม่มีข้อมูลให้เป็น 0 เพื่อให้กราฟต่อเนื่อง
  const byDay = new Map(dailyRows.map((r: any) => [formatDay(r.day), r]));
  const daily: { day: string; visitors: number; page_views: number }[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const day = bangkokDay(-i);
    const r: any = byDay.get(day);
    daily.push({ day, visitors: Number(r?.visitors ?? 0), page_views: Number(r?.page_views ?? 0) });
  }

  const last = (n: number) => sum(daily.slice(-n));
  return {
    today,
    range,
    real_total: real.visitors,
    adjustment: adj,
    total: Math.max(0, real.visitors + adj),
    page_views_total: real.page_views,
    show_public: showPublic,
    stats: { today: last(1), last7: last(7), last30: last(30), range: sum(daily) },
    daily,
    pages: pages.map((p: any) => ({ page: p.page, views: Number(p.views) })),
    languages: langs.map((l: any) => ({ lang: l.lang ?? 'unknown', count: Number(l.n) })),
    devices: devices.map((d: any) => ({ device: d.device ?? 'unknown', count: Number(d.n) })),
    history: history.map((h: any) => ({ ...h, day: h.day ? formatDay(h.day) : null })),
  };
}

/** mysql2 คืน DATE เป็น Date (เวลาท้องถิ่นของเซิร์ฟเวอร์) หรือ string — แปลงเป็น YYYY-MM-DD เสมอ */
function formatDay(v: unknown): string {
  if (typeof v === 'string') return v.slice(0, 10);
  const d = v as Date;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------------------------------------------------------------------------
// แก้ไขจำนวนนับ (Admin)

async function audit(row: {
  kind: 'total' | 'day' | 'reset';
  day?: string;
  delta: number;
  before: number;
  after: number;
  note?: string;
  admin: string;
}) {
  await db('visit_adjustments').insert({
    id: uuidv4(),
    kind: row.kind,
    day: row.day ?? null,
    delta: row.delta,
    before_value: row.before,
    after_value: row.after,
    note: row.note?.slice(0, 255) ?? null,
    admin_email: row.admin,
  });
}

/** ปรับยอดรวมที่แสดง: ตั้งเป็นค่าที่ต้องการ (set_total) หรือบวก/ลบจากยอดปัจจุบัน (add) — ไม่แตะข้อมูลจริงรายวัน */
export async function adjustTotal(
  mode: 'set_total' | 'add',
  value: number,
  admin: string,
  note?: string
) {
  const [real, adj] = await Promise.all([realTotals(), getAdjustment()]);
  const before = Math.max(0, real.visitors + adj);
  const newAdj = mode === 'set_total' ? value - real.visitors : adj + value;
  await setSetting(KEY_ADJ, String(newAdj));
  const after = Math.max(0, real.visitors + newAdj);
  await audit({ kind: 'total', delta: after - before, before, after, note, admin });
  clearPublicCache();
  return { before, after, adjustment: newAdj };
}

/** แก้ตัวเลขของวันใดวันหนึ่งโดยตรง (ผู้เข้าชม / จำนวนการเปิดหน้า) */
export async function setDay(day: string, patch: { visitors?: number; page_views?: number }, admin: string, note?: string) {
  const cur = await db('visit_daily').where({ day }).first();
  const before = Number(cur?.visitors ?? 0);
  const visitors = patch.visitors ?? before;
  const pageViews = patch.page_views ?? Number(cur?.page_views ?? 0);
  await db.raw(
    'insert into visit_daily (day, visitors, page_views) values (?, ?, ?) on duplicate key update visitors = values(visitors), page_views = values(page_views)',
    [day, visitors, pageViews]
  );
  await audit({ kind: 'day', day, delta: visitors - before, before, after: visitors, note, admin });
  clearPublicCache();
  return { day, visitors, page_views: pageViews };
}

/** ล้างสถิติทั้งหมดเริ่มนับใหม่ (ใช้ก่อนเปิดตัวจริง เพื่อลบยอดจากช่วงทดสอบ) */
export async function resetAll(admin: string) {
  const [real, adj] = await Promise.all([realTotals(), getAdjustment()]);
  const before = Math.max(0, real.visitors + adj);
  await db.transaction(async (trx) => {
    await trx('visit_seen').del();
    await trx('visit_daily').del();
    await trx('visit_page_daily').del();
  });
  await setSetting(KEY_ADJ, '0');
  await audit({ kind: 'reset', delta: -before, before, after: 0, note: 'ล้างสถิติทั้งหมด', admin });
  clearPublicCache();
}
