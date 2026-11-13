"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listNews = listNews;
exports.adminList = adminList;
exports.adminSave = adminSave;
exports.adminRemove = adminRemove;
const zod_1 = require("zod");
const db_1 = require("../config/db");
const id_1 = require("../utils/id");
const response_1 = require("../utils/response");
const l3 = (r, f) => ({ th: r[`${f}_th`] ?? '', en: r[`${f}_en`] ?? '', zh: r[`${f}_zh`] ?? '' });
const present = (r) => ({
    id: r.slug,
    category: r.category,
    title: l3(r, 'title'),
    summary: l3(r, 'summary'),
    body: l3(r, 'body'),
    image_url: r.image_url,
    published_at: r.published_at,
});
/** ข่าวที่เผยแพร่แล้ว เรียงใหม่ไปเก่า (หน้าสาธารณะ) */
async function listNews(limit = 50) {
    const rows = await (0, db_1.db)('news').where('is_published', true).andWhere('published_at', '<=', db_1.db.fn.now())
        .orderBy('published_at', 'desc').limit(limit);
    return rows.map(present);
}
async function adminList() {
    return (0, db_1.db)('news').orderBy('published_at', 'desc').limit(500);
}
const text = (n) => zod_1.z.string().max(n).nullable().optional();
const schema = zod_1.z.object({
    slug: zod_1.z.string().trim().max(120).regex(/^[a-z0-9-]*$/, 'slug ใช้ได้เฉพาะ a-z 0-9 และ -').optional(),
    category: zod_1.z.string().max(40).default('news'),
    title_th: zod_1.z.string().trim().min(1).max(500), title_en: text(500), title_zh: text(500),
    summary_th: text(2000), summary_en: text(2000), summary_zh: text(2000),
    body_th: zod_1.z.string().min(1).max(50000), body_en: text(50000), body_zh: text(50000),
    image_url: zod_1.z.string().max(512).regex(/^\/(?!\/)/, 'ที่อยู่ภาพต้องขึ้นต้นด้วย / (ภาพในเว็บไซต์นี้)').nullable().optional(),
    is_published: zod_1.z.boolean().default(true),
    published_at: zod_1.z.string().datetime().optional(),
});
async function adminSave(id, input) {
    const parsed = schema.safeParse(input);
    if (!parsed.success)
        throw (0, response_1.BadRequest)('ข้อมูลข่าวไม่ถูกต้อง', parsed.error.flatten());
    const d = parsed.data;
    const row = { ...d };
    if (d.published_at)
        row.published_at = new Date(d.published_at);
    else if (!id)
        row.published_at = new Date();
    if (!row.slug) {
        // สร้าง slug ให้เฉพาะข่าวใหม่ — แก้ข่าวเดิมต้องไม่เปลี่ยนลิงก์
        if (id)
            delete row.slug;
        else
            row.slug = `news-${Date.now().toString(36)}`;
    }
    if (id) {
        const n = await (0, db_1.db)('news').where({ id }).update(row);
        if (!n)
            throw (0, response_1.NotFound)('News');
        return { id };
    }
    const newId = (0, id_1.newId)();
    await (0, db_1.db)('news').insert({ id: newId, ...row });
    return { id: newId };
}
async function adminRemove(id) {
    const n = await (0, db_1.db)('news').where({ id }).del();
    if (!n)
        throw (0, response_1.NotFound)('News');
    return { deleted: true };
}
