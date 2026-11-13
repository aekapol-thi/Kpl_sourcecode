"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.installIpGuard = installIpGuard;
const response_1 = require("../utils/response");
/**
 * จำกัดผู้ที่เข้าหน้า /install และ /api/install — กันคนภายนอกชิงติดตั้ง (ตั้ง Superadmin เอง) ก่อนผู้ดูแลตัวจริง
 *
 *  - ค่าเริ่มต้น: อนุญาตเฉพาะการเรียกจากเครื่องเซิร์ฟเวอร์เอง (127.0.0.1 / ::1) เช่น http://localhost:5000/install
 *  - ต้องการติดตั้งจากเครื่องอื่น: ตั้งค่า INSTALL_ALLOWED_IPS=203.0.113.10,10.0.0.5 (คั่นด้วยจุลภาค) แล้วรีสตาร์ตบริการ
 *  - INSTALL_OPEN=true ปิดการตรวจนี้ (ไม่แนะนำ ใช้เฉพาะเครื่องทดสอบ)
 *
 * IP ของผู้ใช้มาจาก req.ip (trust proxy = 1) จึงเป็น IP จริงเมื่ออยู่หลัง IIS/ARR ที่เติม X-Forwarded-For
 */
const LOOPBACK = new Set(['127.0.0.1', '::1']);
const normalize = (ip) => (ip ?? '').replace(/^::ffff:/i, '');
function allowedList() {
    return (process.env.INSTALL_ALLOWED_IPS ?? '')
        .split(',')
        .map((s) => normalize(s.trim()))
        .filter(Boolean);
}
function installIpGuard(req, _res, next) {
    if (process.env.INSTALL_OPEN === 'true')
        return next();
    const ip = normalize(req.ip);
    if (LOOPBACK.has(ip) || allowedList().includes(ip))
        return next();
    return next(new response_1.AppError(403, 'INSTALL_FORBIDDEN', 'ตัวติดตั้งเปิดให้ใช้เฉพาะจากเครื่องเซิร์ฟเวอร์ หรือ IP ที่กำหนดใน INSTALL_ALLOWED_IPS'));
}
