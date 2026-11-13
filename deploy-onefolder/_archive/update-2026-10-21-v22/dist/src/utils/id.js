"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newId = void 0;
const uuid_1 = require("uuid");
/**
 * MySQL/MariaDB ไม่มีฟังก์ชัน default อย่าง gen_random_uuid() ของ Postgres ที่ใช้ได้ทุกเวอร์ชัน
 * (UUID() ของ MySQL ใช้เป็น DEFAULT ได้เฉพาะ 8.0.13+) จึง generate ฝั่งแอปแทนเพื่อรองรับ
 * MySQL/MariaDB รุ่นเก่าที่ shared hosting มักติดตั้งไว้
 */
const newId = () => (0, uuid_1.v4)();
exports.newId = newId;
//# sourceMappingURL=id.js.map