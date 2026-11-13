"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearPublicCache = exports.setShowPublic = exports.getShowPublic = exports.getAdjustment = exports.isBot = void 0;
exports.bangkokDay = bangkokDay;
exports.normalizePage = normalizePage;
exports.recordHit = recordHit;
exports.publicSummary = publicSummary;
exports.adminSummary = adminSummary;
exports.adjustTotal = adjustTotal;
exports.setDay = setDay;
exports.resetAll = resetAll;
const uuid_1 = require("uuid");
const db_1 = require("../config/db");
/**
 * นับผู้เข้าชมเว็บไซต์
 *  - "ผู้เข้าชม" = เบราว์เซอร์ที่ไม่ซ้ำกันต่อวัน (visitor_id สุ่มเก็บในเครื่องผู้ชม) — เปิดกี่หน้าในวันเดียวกันนับเป็น 1 คน
 *  - "การเปิดหน้า" = จำนวนครั้งที่เปิดหน้าแรก/นิทรรศการ นับทุกครั้ง
 *  - วันตัดที่เที่ยงคืนเวลาไทย (Asia/Bangkok)
 *  - ยอดที่แสดง = ยอดจริงที่นับได้ + ค่าปรับของผู้ดูแล (adjustment) — ปรับขึ้น/ลงได้จาก Admin Portal
 */
const TZ = 'Asia/Bangkok';
/** วันที่ปัจจุบันเป็น YYYY-MM-DD ตามเวลาไทย (offset วัน ใช้ย้อนหลัง) */
function bangkokDay(offsetDays = 0) {
    const d = new Date(Date.now() + offsetDays * 86_400_000);
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http|java\/|facebookexternalhit|preview/i;
const isBot = (ua) => !ua || BOT_RE.test(ua);
exports.isBot = isBot;
const deviceOf = (ua) => (/mobile|android|iphone|ipad|ipod/i.test(ua) ? 'mobile' : 'desktop');
/** หน้าที่นับเป็นการเปิดหน้า (หน้าแรก และหน้านิทรรศการ) — ไม่นับ /admin /install */
function normalizePage(path) {
    const p = path.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
    if (p === '/')
        return '/';
    return /^\/exhibition\/[a-zA-Z0-9_-]{1,100}$/.test(p) ? p : null;
}
// ---------------------------------------------------------------------------
// ค่าตั้งค่า (เก็บในตาราง app_settings)
const KEY_ADJ = 'visitors.adjustment';
const KEY_PUBLIC = 'visitors.show_public';
async function getSetting(key) {
    try {
        const row = await (0, db_1.db)('app_settings').where({ key }).first('value');
        return row?.value ?? undefined;
    }
    catch {
        return undefined;
    }
}
async function setSetting(key, value) {
    await (0, db_1.db)('app_settings').where({ key }).del();
    await (0, db_1.db)('app_settings').insert({ key, value, updated_at: new Date() });
}
const getAdjustment = async () => Number(await getSetting(KEY_ADJ)) || 0;
exports.getAdjustment = getAdjustment;
const getShowPublic = async () => (await getSetting(KEY_PUBLIC)) !== 'false'; // เริ่มต้น: แสดง
exports.getShowPublic = getShowPublic;
const setShowPublic = (v) => setSetting(KEY_PUBLIC, String(v));
exports.setShowPublic = setShowPublic;
async function recordHit(input) {
    if ((0, exports.isBot)(input.userAgent))
        return { counted: false, newVisitor: false };
    const day = bangkokDay();
    const page = normalizePage(input.path);
    const lang = ['th', 'en', 'zh'].includes(input.lang ?? '') ? input.lang : null;
    const device = deviceOf(input.userAgent ?? '');
    let newVisitor = false;
    await db_1.db.transaction(async (trx) => {
        // insert ignore: ถ้าวันนี้นับ visitor_id นี้แล้ว affectedRows = 0
        const [res] = await trx.raw('insert ignore into visit_seen (visitor_id, day, lang, device) values (?, ?, ?, ?)', [
            input.visitorId,
            day,
            lang,
            device,
        ]);
        newVisitor = Number(res.affectedRows ?? 0) > 0;
        await trx.raw('insert into visit_daily (day, visitors, page_views) values (?, ?, ?) ' +
            'on duplicate key update visitors = visitors + values(visitors), page_views = page_views + values(page_views)', [day, newVisitor ? 1 : 0, page ? 1 : 0]);
        if (page) {
            await trx.raw('insert into visit_page_daily (day, page, views) values (?, ?, 1) on duplicate key update views = views + 1', [day, page]);
        }
    });
    // มีผู้ชมใหม่ → ตัวเลขที่แคชไว้เก่าแล้ว
    if (newVisitor)
        (0, exports.clearPublicCache)();
    return { counted: true, newVisitor };
}
// ---------------------------------------------------------------------------
// สรุปสำหรับแสดงผล
const sum = (rows) => rows.reduce((a, r) => ({ visitors: a.visitors + Number(r.visitors), page_views: a.page_views + Number(r.page_views) }), {
    visitors: 0,
    page_views: 0,
});
async function realTotals() {
    const [r] = await (0, db_1.db)('visit_daily').sum({ visitors: 'visitors', page_views: 'page_views' });
    return { visitors: Number(r?.visitors ?? 0), page_views: Number(r?.page_views ?? 0) };
}
let publicCache = null;
/** ตัวเลขสำหรับหน้าเว็บสาธารณะ (แคช 30 วินาที) */
async function publicSummary() {
    if (publicCache && Date.now() - publicCache.at < 30_000)
        return publicCache.value;
    const [enabled, real, adj] = await Promise.all([(0, exports.getShowPublic)(), realTotals(), (0, exports.getAdjustment)()]);
    const value = { enabled, total: Math.max(0, real.visitors + adj) };
    publicCache = { at: Date.now(), value };
    return value;
}
const clearPublicCache = () => {
    publicCache = null;
};
exports.clearPublicCache = clearPublicCache;
async function adminSummary(days) {
    const range = Math.min(365, Math.max(7, Math.round(days) || 30));
    const from = bangkokDay(-(range - 1));
    const today = bangkokDay();
    const [real, adj, showPublic, dailyRows, pages, langs, devices, history] = await Promise.all([
        realTotals(),
        (0, exports.getAdjustment)(),
        (0, exports.getShowPublic)(),
        (0, db_1.db)('visit_daily').where('day', '>=', from).orderBy('day'),
        (0, db_1.db)('visit_page_daily')
            .where('day', '>=', from)
            .groupBy('page')
            .select('page')
            .sum({ views: 'views' })
            .orderBy('views', 'desc')
            .limit(12),
        (0, db_1.db)('visit_seen').where('day', '>=', from).groupBy('lang').select('lang').count({ n: '*' }),
        (0, db_1.db)('visit_seen').where('day', '>=', from).groupBy('device').select('device').count({ n: '*' }),
        (0, db_1.db)('visit_adjustments').orderBy('created_at', 'desc').limit(20),
    ]);
    // เติมวันที่ไม่มีข้อมูลให้เป็น 0 เพื่อให้กราฟต่อเนื่อง
    const byDay = new Map(dailyRows.map((r) => [formatDay(r.day), r]));
    const daily = [];
    for (let i = range - 1; i >= 0; i--) {
        const day = bangkokDay(-i);
        const r = byDay.get(day);
        daily.push({ day, visitors: Number(r?.visitors ?? 0), page_views: Number(r?.page_views ?? 0) });
    }
    const last = (n) => sum(daily.slice(-n));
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
        pages: pages.map((p) => ({ page: p.page, views: Number(p.views) })),
        languages: langs.map((l) => ({ lang: l.lang ?? 'unknown', count: Number(l.n) })),
        devices: devices.map((d) => ({ device: d.device ?? 'unknown', count: Number(d.n) })),
        history: history.map((h) => ({ ...h, day: h.day ? formatDay(h.day) : null })),
    };
}
/** mysql2 คืน DATE เป็น Date (เวลาท้องถิ่นของเซิร์ฟเวอร์) หรือ string — แปลงเป็น YYYY-MM-DD เสมอ */
function formatDay(v) {
    if (typeof v === 'string')
        return v.slice(0, 10);
    const d = v;
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
// ---------------------------------------------------------------------------
// แก้ไขจำนวนนับ (Admin)
async function audit(row) {
    await (0, db_1.db)('visit_adjustments').insert({
        id: (0, uuid_1.v4)(),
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
async function adjustTotal(mode, value, admin, note) {
    const [real, adj] = await Promise.all([realTotals(), (0, exports.getAdjustment)()]);
    const before = Math.max(0, real.visitors + adj);
    const newAdj = mode === 'set_total' ? value - real.visitors : adj + value;
    await setSetting(KEY_ADJ, String(newAdj));
    const after = Math.max(0, real.visitors + newAdj);
    await audit({ kind: 'total', delta: after - before, before, after, note, admin });
    (0, exports.clearPublicCache)();
    return { before, after, adjustment: newAdj };
}
/** แก้ตัวเลขของวันใดวันหนึ่งโดยตรง (ผู้เข้าชม / จำนวนการเปิดหน้า) */
async function setDay(day, patch, admin, note) {
    const cur = await (0, db_1.db)('visit_daily').where({ day }).first();
    const before = Number(cur?.visitors ?? 0);
    const visitors = patch.visitors ?? before;
    const pageViews = patch.page_views ?? Number(cur?.page_views ?? 0);
    await db_1.db.raw('insert into visit_daily (day, visitors, page_views) values (?, ?, ?) on duplicate key update visitors = values(visitors), page_views = values(page_views)', [day, visitors, pageViews]);
    await audit({ kind: 'day', day, delta: visitors - before, before, after: visitors, note, admin });
    (0, exports.clearPublicCache)();
    return { day, visitors, page_views: pageViews };
}
/** ล้างสถิติทั้งหมดเริ่มนับใหม่ (ใช้ก่อนเปิดตัวจริง เพื่อลบยอดจากช่วงทดสอบ) */
async function resetAll(admin) {
    const [real, adj] = await Promise.all([realTotals(), (0, exports.getAdjustment)()]);
    const before = Math.max(0, real.visitors + adj);
    await db_1.db.transaction(async (trx) => {
        await trx('visit_seen').del();
        await trx('visit_daily').del();
        await trx('visit_page_daily').del();
    });
    await setSetting(KEY_ADJ, '0');
    await audit({ kind: 'reset', delta: -before, before, after: 0, note: 'ล้างสถิติทั้งหมด', admin });
    (0, exports.clearPublicCache)();
}
//# sourceMappingURL=visitService.js.map