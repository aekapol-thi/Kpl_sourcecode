/**
 * จุดเริ่มต้นสำหรับ cPanel "Setup Node.js App" (Phusion Passenger)
 *
 * Passenger ต้องการไฟล์ระดับ root ของโฟลเดอร์แอปเป็น entry point (ตั้งชื่อ "Application startup file"
 * เป็น app.js ในหน้าตั้งค่า) — ไฟล์นี้แค่โหลดโค้ดที่ build แล้วจาก dist/ ต่อ
 *
 * ก่อนใช้งานต้องรัน `npm run build` ให้มีโฟลเดอร์ dist/ ก่อนเสมอ (ดู README-DEPLOY.md)
 */
require('./dist/src/index.js');
