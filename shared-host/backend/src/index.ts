import { createApp } from './app';
import { config } from './config';
import { logger } from './config/logger';
import { db, checkDbConnection } from './config/db';
import { getRedis } from './config/redis';
import { syncContent, syncState } from './services/contentSync';
import { scanFolder } from './services/sourceIngestService';

async function main() {
  getRedis();

  const dbUp = await checkDbConnection();
  if (!dbUp) logger.warn('ยังเชื่อมต่อฐานข้อมูลไม่ได้ — เซิร์ฟเวอร์จะเริ่มทำงานและลองใหม่ต่อไป');

  // อัปเดตโครงสร้างฐานข้อมูล + เนื้อหานิทรรศการเวอร์ชันใหม่อัตโนมัติ (ไม่ต้องติดตั้งใหม่)
  if (dbUp) {
    await syncContent(db).catch((err) => {
      syncState.error = (err as Error).message;
      logger.error(`Content sync failed: ${(err as Error).message}`);
    });
    // ไฟล์ใหม่ในโฟลเดอร์ knowledge-sources → นำเข้าเป็นความรู้ของ AI (ทำเบื้องหลัง ไม่ให้เว็บเริ่มช้า)
    setTimeout(() => {
      scanFolder().catch((err) => logger.warn(`Knowledge folder scan skipped: ${(err as Error).message}`));
    }, 3000);
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info(`API listening on http://localhost:${config.port} (${config.env})`);
    logger.info(`BytePlus AI: ${config.byteplus.enabled ? 'configured' : 'NOT configured'}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received — shutting down`);
    server.close(async () => {
      await db.destroy().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err) => {
  logger.error(err);
  process.exit(1);
});
