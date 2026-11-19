"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncState = void 0;
exports.syncContent = syncContent;
const logger_1 = require("../config/logger");
const installService_1 = require("./installService");
const chiangrai_1 = require("../content/chiangrai");
const rambhai_1 = require("../content/rambhai");
/** ฐานข้อมูลที่ติดตั้งจากเวอร์ชันแรก ยังมีนิทรรศการตัวอย่างชื่อ "สถาบันพระปกเกล้า" — เปลี่ยนชื่อให้ตรงกับชุดปัจจุบัน */
async function renameLegacyDemo(knex) {
    const legacy = await knex('exhibitions').where({ slug: 'kpi-democracy' }).first('id');
    if (!legacy)
        return;
    const titles = {
        th: 'ประชาธิปไตยไทยและรัชกาลที่ 7',
        en: 'Thai Democracy and King Prajadhipok (Rama VII)',
        zh: '泰国民主与拉玛七世',
    };
    await knex('exhibitions')
        .where({ id: legacy.id })
        .update({ slug: 'thai-democracy-rama7', title: titles.th, created_at: new Date('2026-01-02T00:00:00Z') });
    for (const language of ['th', 'en', 'zh']) {
        await knex('translations')
            .where({ entity_type: 'exhibition', entity_id: legacy.id, field: 'title', language })
            .update({ value: titles[language] });
    }
}
/** ส่วนประวัติบนหน้าแรก: ใช้เนื้อหาใหม่ (ประวัติสมเด็จพระนางเจ้ารำไพพรรณี) — ลบข้อความที่บันทึกไว้เดิมครั้งเดียว แล้วใช้ค่าเริ่มต้นใหม่ Admin แก้ต่อได้ */
async function resetHomeHistory(knex) {
    if (await knex.schema.hasTable('app_settings'))
        await knex('app_settings').where({ key: 'home.history' }).del();
}
const PACKAGES = [
    { slug: 'home-history-bio', version: 1, apply: resetHomeHistory },
    { slug: 'legacy-demo-rename', version: 1, apply: renameLegacyDemo },
    { slug: 'rambhai-exhibitions', version: rambhai_1.RAMBHAI_CONTENT_VERSION, apply: rambhai_1.applyRambhaiContent },
];
/** ข้อผิดพลาดล่าสุดของการอัปเดตฐานข้อมูลตอนเริ่มระบบ (แสดงใน /api/health เพื่อวินิจฉัย) */
exports.syncState = { error: null };
async function syncContent(db, options = {}) {
    const report = { migrations: [], updated: [], upToDate: [] };
    // ยังไม่ติดตั้ง → ปล่อยให้ตัวติดตั้งจัดการ
    const status = await (0, installService_1.checkInstallStatus)(db);
    if (!status.installed) {
        report.skipped = 'not_installed';
        return report;
    }
    const [, migrations] = await db.migrate.latest({ directory: installService_1.MIGRATIONS_DIR, extension: 'js' });
    report.migrations = migrations;
    if (migrations.length)
        logger_1.logger.info(`Content sync: ran migrations ${migrations.join(', ')}`);
    for (const pkg of PACKAGES) {
        const row = await db('content_versions').where({ slug: pkg.slug }).first('version');
        const current = row ? Number(row.version) : null;
        if (!options.force && current !== null && current >= pkg.version) {
            report.upToDate.push(pkg.slug);
            continue;
        }
        await db.transaction(async (trx) => {
            await pkg.apply(trx);
            await trx('content_versions').where({ slug: pkg.slug }).del();
            await trx('content_versions').insert({ slug: pkg.slug, version: pkg.version, applied_at: new Date() });
        });
        report.updated.push({ slug: pkg.slug, from: current, to: pkg.version });
        logger_1.logger.info(`Content sync: ${pkg.slug} updated ${current ?? '-'} → ${pkg.version}`);
    }
    return report;
}
//# sourceMappingURL=contentSync.js.map