"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const config_1 = require("./config");
const logger_1 = require("./config/logger");
const db_1 = require("./config/db");
const redis_1 = require("./config/redis");
const contentSync_1 = require("./services/contentSync");
const sourceIngestService_1 = require("./services/sourceIngestService");
async function main() {
    (0, redis_1.getRedis)();
    // ระบบเดิมที่ยังไม่มี ADMIN_TOKEN_SECRET: สร้างและบันทึกลง .env (ผู้ดูแลต้องเข้าสู่ระบบใหม่ 1 ครั้ง)
    if (!config_1.config.adminTokenSecret) {
        const secret = require('node:crypto').randomBytes(32).toString('hex');
        const envFile = require('./utils/envFile');
        config_1.config.adminTokenSecret = secret;
        if (envFile.envFileExists()) {
            try {
                envFile.writeEnvFile({ ADMIN_TOKEN_SECRET: secret });
            }
            catch (err) {
                logger_1.logger.warn(`เขียน ADMIN_TOKEN_SECRET ลง .env ไม่ได้: ${err.message} — ผู้ดูแลจะต้องเข้าสู่ระบบใหม่ทุกครั้งที่รีสตาร์ต`);
            }
        }
    }
    const dbUp = await (0, db_1.checkDbConnection)();
    if (!dbUp)
        logger_1.logger.warn('ยังเชื่อมต่อฐานข้อมูลไม่ได้ — เซิร์ฟเวอร์จะเริ่มทำงานและลองใหม่ต่อไป');
    const app = (0, app_1.createApp)();
    // เริ่มรับ request ก่อน แล้วค่อยอัปเดตฐานข้อมูล/เนื้อหาเบื้องหลัง — ไม่งั้นตอน Passenger เริ่มแอปใหม่ (หลังว่างนาน)
    // nginx จะตอบ 502 ตลอดเวลาที่รออัปเดตเสร็จ (หลายวินาทีบนโฮสต์ที่ช้า)
    const server = app.listen(config_1.config.port, () => {
        logger_1.logger.info(`API listening on http://localhost:${config_1.config.port} (${config_1.config.env})`);
        logger_1.logger.info(`BytePlus AI: ${config_1.config.byteplus.enabled ? 'configured' : 'NOT configured'}`);
    });
    // อัปเดตโครงสร้างฐานข้อมูล + เนื้อหานิทรรศการเวอร์ชันใหม่อัตโนมัติ (ดู /api/health → sync_error)
    if (dbUp) {
        void (0, contentSync_1.syncContent)(db_1.db)
            .catch((err) => {
            contentSync_1.syncState.error = err.message;
            logger_1.logger.error(`Content sync failed: ${err.message}`);
        })
            .then(() => {
            // ไฟล์ใหม่ในโฟลเดอร์ knowledge-sources → นำเข้าเป็นความรู้ของ AI (ทำเบื้องหลัง)
            setTimeout(() => {
                (0, sourceIngestService_1.scanFolder)().catch((err) => logger_1.logger.warn(`Knowledge folder scan skipped: ${err.message}`));
            }, 3000);
            // นโยบายบัญชี: ระงับบัญชีผู้ดูแลที่ไม่ได้ใช้งานนานเกินกำหนด (ตั้งที่ Admin > ผู้ใช้งาน) — ตอนเริ่มและทุก 6 ชั่วโมง
            const userAdmin = require('./services/userAdminService');
            const checkInactive = () => userAdmin
                .suspendInactive()
                .then((list) => list.length && logger_1.logger.info(`Auto-suspended inactive accounts: ${list.join(', ')}`))
                .catch((err) => logger_1.logger.warn(`Inactive-account check skipped: ${err.message}`));
            setTimeout(checkInactive, 5000);
            setInterval(checkInactive, 6 * 60 * 60 * 1000).unref();
        });
    }
    const shutdown = async (signal) => {
        logger_1.logger.info(`${signal} received — shutting down`);
        server.close(async () => {
            await db_1.db.destroy().catch(() => undefined);
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
    process.on('SIGINT', () => void shutdown('SIGINT'));
}
main().catch((err) => {
    logger_1.logger.error(err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map