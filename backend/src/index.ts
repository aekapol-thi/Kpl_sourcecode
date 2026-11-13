import { createApp } from './app';
import { config } from './config';
import { logger } from './config/logger';
import { db, checkDbConnection } from './config/db';
import { getRedis } from './config/redis';

async function main() {
  getRedis();

  const dbUp = await checkDbConnection();
  if (!dbUp) logger.warn('ยังเชื่อมต่อฐานข้อมูลไม่ได้ — เซิร์ฟเวอร์จะเริ่มทำงานและลองใหม่ต่อไป');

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
