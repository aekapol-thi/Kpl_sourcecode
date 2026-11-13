import type { Knex } from 'knex';
import { logger } from '../config/logger';
import { MIGRATIONS_DIR, checkInstallStatus } from './installService';
import { applyChiangRaiContent, CHIANGRAI_CONTENT_VERSION, CHIANGRAI_SLUG } from '../content/chiangrai';

/**
 * อัปเดตข้อมูลโดยไม่ต้องติดตั้งใหม่
 *
 * ทุกครั้งที่แอปเริ่มทำงาน (Restart App ใน Plesk) ระบบจะ:
 *   1) รัน migration ที่ยังไม่เคยรัน (เพิ่มตาราง/คอลัมน์ใหม่)
 *   2) ถ้าเนื้อหานิทรรศการในไฟล์ใหม่กว่าในฐานข้อมูล (ดูจากเลขเวอร์ชัน) → แทนที่ห้อง/ชิ้นงาน/ทัวร์ของนิทรรศการนั้น
 * โดยไม่แตะ Superadmin, Knowledge Base, สถิติ และนิทรรศการอื่น
 */

interface ContentPackage {
  slug: string;
  version: number;
  apply: (knex: Knex) => Promise<void>;
}

/** ฐานข้อมูลที่ติดตั้งจากเวอร์ชันแรก ยังมีนิทรรศการตัวอย่างชื่อ "สถาบันพระปกเกล้า" — เปลี่ยนชื่อให้ตรงกับชุดปัจจุบัน */
async function renameLegacyDemo(knex: Knex): Promise<void> {
  const legacy = await knex('exhibitions').where({ slug: 'kpi-democracy' }).first('id');
  if (!legacy) return;
  const titles = {
    th: 'ประชาธิปไตยไทยและรัชกาลที่ 7',
    en: 'Thai Democracy and King Prajadhipok (Rama VII)',
    zh: '泰国民主与拉玛七世',
  } as const;
  await knex('exhibitions')
    .where({ id: legacy.id })
    .update({ slug: 'thai-democracy-rama7', title: titles.th, created_at: new Date('2026-01-02T00:00:00Z') });
  for (const language of ['th', 'en', 'zh'] as const) {
    await knex('translations')
      .where({ entity_type: 'exhibition', entity_id: legacy.id, field: 'title', language })
      .update({ value: titles[language] });
  }
}

const PACKAGES: ContentPackage[] = [
  { slug: 'legacy-demo-rename', version: 1, apply: renameLegacyDemo },
  { slug: CHIANGRAI_SLUG, version: CHIANGRAI_CONTENT_VERSION, apply: applyChiangRaiContent },
];

/** ข้อผิดพลาดล่าสุดของการอัปเดตฐานข้อมูลตอนเริ่มระบบ (แสดงใน /api/health เพื่อวินิจฉัย) */
export const syncState: { error: string | null } = { error: null };

export interface SyncReport {
  skipped?: string;
  migrations: string[];
  updated: { slug: string; from: number | null; to: number }[];
  upToDate: string[];
}

export async function syncContent(db: Knex, options: { force?: boolean } = {}): Promise<SyncReport> {
  const report: SyncReport = { migrations: [], updated: [], upToDate: [] };

  // ยังไม่ติดตั้ง → ปล่อยให้ตัวติดตั้งจัดการ
  const status = await checkInstallStatus(db);
  if (!status.installed) {
    report.skipped = 'not_installed';
    return report;
  }

  const [, migrations] = await db.migrate.latest({ directory: MIGRATIONS_DIR, extension: 'js' });
  report.migrations = migrations;
  if (migrations.length) logger.info(`Content sync: ran migrations ${migrations.join(', ')}`);

  for (const pkg of PACKAGES) {
    const row = await db('content_versions').where({ slug: pkg.slug }).first('version');
    const current: number | null = row ? Number(row.version) : null;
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
    logger.info(`Content sync: ${pkg.slug} updated ${current ?? '-'} → ${pkg.version}`);
  }

  return report;
}
