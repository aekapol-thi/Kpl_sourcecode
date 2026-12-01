"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.installIpGuard = installIpGuard;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const response_1 = require("../utils/response");
/**
 * จำกัดผู้ที่เข้าหน้า /install และ /api/install — กันคนภายนอกชิงติดตั้ง (ตั้ง Superadmin เอง) ก่อนผู้ดูแลตัวจริง
 *
 *  - ค่าเริ่มต้น: อนุญาตเฉพาะการเรียกจากเครื่องเซิร์ฟเวอร์เอง (127.0.0.1 / ::1) เช่น http://localhost:5000/install
 *  - อนุญาต IP อื่นได้ 2 วิธี (ใช้วิธีใดก็ได้):
 *      1) ตัวแปร INSTALL_ALLOWED_IPS=203.0.113.10,10.0.0.5 (Windows Service / Plesk > Node.js > Custom environment variables)
 *      2) ไฟล์ install-allow.txt ในโฟลเดอร์แอป บรรทัดละ 1 IP (สร้างผ่าน Plesk File Manager ได้ — เหมาะกับ Shared Host
 *         ที่ไม่มี SSH) ไฟล์นี้อ่านทุกครั้งที่มีคำขอ ไม่ต้อง Restart · ติดตั้งเสร็จแล้วควรลบทิ้ง
 *  - INSTALL_OPEN=true ปิดการตรวจนี้ (ไม่แนะนำ ใช้เฉพาะเครื่องทดสอบ)
 *  - ถูกปฏิเสธ: ข้อความแจ้ง IP ที่ระบบเห็น เพื่อคัดลอกไปใส่ในไฟล์ได้ทันที
 *
 * IP ของผู้ใช้มาจาก req.ip (trust proxy = 1) จึงเป็น IP จริงเมื่ออยู่หลัง IIS/ARR หรือ nginx ของ Plesk ที่เติม X-Forwarded-For
 */
const LOOPBACK = new Set(['127.0.0.1', '::1']);
const ALLOW_FILE = node_path_1.default.join(process.cwd(), 'install-allow.txt');
const normalize = (ip) => (ip ?? '').replace(/^::ffff:/i, '');
function allowedList() {
    const fromEnv = (process.env.INSTALL_ALLOWED_IPS ?? '').split(',');
    let fromFile = [];
    try {
        fromFile = node_fs_1.default.readFileSync(ALLOW_FILE, 'utf8').split(/[\r\n,]+/);
    }
    catch {
        /* ไม่มีไฟล์ — ใช้เฉพาะค่าจากตัวแปรสภาพแวดล้อม */
    }
    return [...fromEnv, ...fromFile]
        .map((s) => normalize(s.replace(/#.*$/, '').trim()))
        .filter(Boolean);
}
function installIpGuard(req, _res, next) {
    if (process.env.INSTALL_OPEN === 'true')
        return next();
    const ip = normalize(req.ip);
    if (LOOPBACK.has(ip) || allowedList().includes(ip))
        return next();
    return next(new response_1.AppError(403, 'INSTALL_FORBIDDEN', `ตัวติดตั้งเปิดให้ใช้เฉพาะจากเครื่องเซิร์ฟเวอร์ หรือ IP ที่อนุญาต — IP ของคุณคือ ${ip || 'ไม่ทราบ'} ` +
        `ให้ใส่ IP นี้ในไฟล์ install-allow.txt ในโฟลเดอร์แอป (หรือตัวแปร INSTALL_ALLOWED_IPS) แล้วโหลดหน้านี้ใหม่`, { ip }));
}
