/**
 * จุดเริ่มต้นสำหรับ Plesk > Node.js (Phusion Passenger) — Host ATOM Shared Hosting
 *
 * ตั้งค่าใน Plesk:  Application Root = โฟลเดอร์นี้ · Document Root = โฟลเดอร์ public · Application Startup File = app.js
 * ไฟล์นี้แค่โหลดโค้ดที่ build แล้วใน dist/ (ไม่ต้อง build บนโฮสต์ และไม่ต้องรัน npm — node_modules แนบมาแล้ว)
 *
 * ทุกพาธของระบบ (.env, public/uploads, knowledge-sources, tmp/restart.txt) อิงจากโฟลเดอร์นี้
 * จึงตั้งโฟลเดอร์ทำงานให้ตรงก่อนเสมอ เผื่อ Passenger เริ่มแอปจากโฟลเดอร์อื่น
 */
process.chdir(__dirname);
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'production';
require('./dist/src/index.js');
