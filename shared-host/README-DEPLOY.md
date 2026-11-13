# Deploy บน Shared Hosting (cPanel + MySQL/MariaDB)

โฟลเดอร์นี้เป็นเวอร์ชันดัดแปลงของ [backend](../backend) หลัก (ที่ใช้ Docker + PostgreSQL + Redis)
ให้รันได้บน Shared Hosting แบบ cPanel ทั่วไป **โดยไม่แตะโค้ดเดิม** — ทั้งสองเวอร์ชันอยู่คู่กันได้

## สรุปสิ่งที่ต่างจากเวอร์ชัน Docker

| | เวอร์ชัน Docker (หลัก) | เวอร์ชัน Shared Host (โฟลเดอร์นี้) |
|---|---|---|
| ฐานข้อมูล | PostgreSQL | **MySQL/MariaDB** |
| Cache | Redis (บังคับมี) | Redis **ไม่บังคับ** (ปล่อยว่างได้ ระบบทำงานต่อได้) |
| รันด้วย | Docker Compose | **Phusion Passenger** (cPanel "Setup Node.js App") |
| ค้นหา Knowledge Base | PostgreSQL `pg_trgm` (similarity 0-1) | MySQL **FULLTEXT + ngram parser** (คะแนนคนละสเกล) |
| UUID | สร้างฝั่ง DB (`gen_random_uuid()`) | สร้างฝั่งแอป (`uuid` package) — รองรับ MySQL/MariaDB รุ่นเก่าด้วย |

**Frontend ไม่ต้องแก้อะไรเลย** — เป็นไฟล์ static ล้วน ใช้โฟลเดอร์ [`frontend/`](../frontend) เดิมได้ทันที
แค่ตั้งค่า `VITE_API_URL` ให้ชี้ไปที่ backend บน shared host ตอน build (ดูขั้นตอนด้านล่าง)

---

## ⚠️ เช็คก่อนเริ่ม: MySQL แท้ หรือ MariaDB?

ระบบค้นหา Knowledge Base (ตอบคำถาม AI แบบมีข้อมูลอ้างอิง) ใช้ FULLTEXT index แบบ **ngram parser**
ซึ่ง **มีเฉพาะใน MySQL แท้ (5.7.6+ หรือ 8.0)** — **MariaDB ไม่รองรับ ngram parser**

ถ้า host ของคุณใช้ MariaDB (พบบ่อยใน shared hosting ราคาประหยัด) migration จะ **fallback อัตโนมัติ**
เป็น FULLTEXT index ธรรมดา (ตัดคำตามช่องว่าง) ซึ่ง**ค้นหาภาษาไทย/จีนได้แย่กว่ามาก** (อังกฤษยังพอใช้ได้)
เพราะภาษาไทย/จีนไม่มีช่องว่างระหว่างคำ

**วิธีเช็ค**: ถามฝ่ายซัพพอร์ตของ host หรือรัน `SELECT VERSION();` ใน phpMyAdmin — ถ้าเห็นคำว่า "MariaDB" ในผลลัพธ์ คือ MariaDB

---

## ขั้นตอน Deploy

### 1. สร้างฐานข้อมูล MySQL บน cPanel
1. เข้า cPanel → **MySQL® Databases**
2. สร้าง database ใหม่ (เช่น `jbics`) → cPanel จะตั้งชื่อจริงเป็น `cpaneluser_jbics`
3. สร้าง user ใหม่ + ตั้งรหัสผ่าน → เพิ่ม user เข้า database พร้อมสิทธิ์ **ALL PRIVILEGES**
4. จดค่าทั้งหมดไว้ (host มักเป็น `localhost`, port `3306`)

### 2. Setup Node.js App
1. เข้า cPanel → **Setup Node.js App** → Create Application
2. **Node.js version**: เลือกเวอร์ชันล่าสุดที่มี (ต้องการ Node 18 ขึ้นไป)
3. **Application root**: เช่น `jbics-backend` (โฟลเดอร์นี้จะถูกสร้างใต้ home directory)
4. **Application URL**: โดเมน/ซับโดเมนที่จะให้ API รัน เช่น `api.yourdomain.com`
5. **Application startup file**: พิมพ์ `app.js`
6. กด Create

### 3. อัปโหลดไฟล์
อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์ `shared-host/backend/` นี้ (ยกเว้น `node_modules/`, `dist/`) ไปยัง
Application root ที่สร้างไว้ ผ่าน File Manager หรือ FTP/Git

### 4. ติดตั้ง dependencies และ build
เปิด **Terminal** ในหน้า Setup Node.js App (ปุ่ม "Enter to the virtual environment" จะให้คำสั่ง `source` มา) แล้วรัน:

```bash
npm install --omit=dev
npm install --save-dev typescript @types/node
npm run build
```

*(ถ้า host ไม่มี SSH/Terminal ให้ build บนเครื่องตัวเองก่อน แล้วอัปโหลดโฟลเดอร์ `dist/` ที่ได้ขึ้นไปแทน)*

### 5. Restart แอปครั้งแรก
กลับไปหน้า Setup Node.js App → กด **Restart** (ตอนนี้ยังไม่มี `.env` ก็ไม่เป็นไร — แอปจะรันในโหมดติดตั้ง)

### 6. ตั้งค่าระบบผ่าน Installation Wizard 🧙
เปิดเบราว์เซอร์ไปที่ **`https://api.yourdomain.com/install`** — จะเจอหน้าตั้งค่าแบบเดียวกับตัวติดตั้ง WordPress:

1. **กรอกข้อมูลฐานข้อมูล** (Host, Port, ชื่อฐานข้อมูล, Username, Password ที่สร้างไว้ในขั้นตอนที่ 1) → กด "ทดสอบการเชื่อมต่อ"
2. **สร้างบัญชี Superadmin** — อีเมล + รหัสผ่านที่ต้องการ (อย่างน้อย 8 ตัวอักษร มีทั้งตัวอักษรและตัวเลข)
3. (ไม่บังคับ) ใส่โดเมนที่อนุญาต (CORS) และค่า BytePlus AI ได้เลยในหน้าเดียวกัน — หรือข้ามไปตั้งทีหลังผ่าน `.env` ก็ได้
4. กด **"ติดตั้งระบบ"** — ระบบจะรัน migration ให้อัตโนมัติ, สร้างบัญชี admin, และเขียนไฟล์ `.env` ให้เอง

ตัวติดตั้งนี้**ล็อกตัวเองอัตโนมัติ**หลังติดตั้งสำเร็จ (เช็คจากฐานข้อมูลจริงว่ามีบัญชี admin อยู่แล้ว) — เข้า `/install` ซ้ำจะขึ้น "ติดตั้งเสร็จสมบูรณ์แล้ว" แทน ป้องกันคนอื่นมาติดตั้งทับ

> **ทางเลือกสำหรับสาย SSH**: ถ้าอยากตั้งค่าเองผ่าน Terminal แทน wizard — คัดลอก `.env.example` เป็น `.env`, กรอกค่าเอง, แล้วรัน `npm run migrate` (ข้ามขั้นตอนที่ 6 ไปเลย)

### 7. Restart แอปอีกครั้ง
กลับไปหน้า Setup Node.js App → กด **Restart** (จำเป็น — ต้อง restart เพื่อให้ `.env` ที่ wizard เขียนให้มีผลจริง)

### 8. (ไม่บังคับ) นำเข้า Knowledge Base เพิ่มเติม
อัปโหลดไฟล์ CSV ของคุณ (ดูรูปแบบใน [`knowledge/knowledge-template.csv`](backend/knowledge/knowledge-template.csv)) แล้วรันใน Terminal:

```bash
node dist/src/scripts/importKnowledge.js ./knowledge/your-file.csv
```

### 9. (ไม่บังคับ) ใส่ข้อมูลตัวอย่าง
ถ้าอยากได้ห้อง/ชิ้นงานตัวอย่างไว้ทดสอบก่อน (ไม่จำเป็นถ้าจะใส่เนื้อหาจริงเองทั้งหมด):

```bash
npm run seed
```

### 10. ทดสอบ
เปิด `https://api.yourdomain.com/api/health` — ควรได้ `{"status":"ok","db":"up",...}`

---

## Build และ Deploy Frontend

**ไม่ต้อง copy โค้ด frontend มาที่นี่** — ใช้โฟลเดอร์ [`frontend/`](../frontend) เดิม:

```bash
cp shared-host/frontend.env.production.example frontend/.env.production
# แก้ VITE_API_URL ในไฟล์นั้นให้ตรงกับ backend จริง
cd frontend
npm run build
```

อัปโหลดเนื้อหาในโฟลเดอร์ `frontend/dist/` ทั้งหมดไปที่ `public_html/` (หรือซับโดเมนที่ต้องการ) ผ่าน File Manager/FTP

---

## ข้อจำกัดที่ควรรู้

1. **ไม่มี Redis** → ไม่มี response cache แต่ละ request ยิงฐานข้อมูลตรง (ยอมรับได้สำหรับเว็บขนาดสถาบัน ไม่ใช่ high-traffic)
2. **FULLTEXT threshold** (`KNOWLEDGE_MATCH_THRESHOLD`) ต้องทดสอบปรับเองหลังใส่ข้อมูลจริง — สเกลคะแนนของ MySQL ไม่เหมือน PostgreSQL
3. **Passenger บางเจ้า sleep แอปที่ไม่มีคนใช้งานนาน ๆ** (cold start ช้าขึ้นเล็กน้อยตอนแรก) — เป็นเรื่องปกติของ shared hosting
4. **การอัปเดตโค้ดในอนาคต**: ต้อง `npm run build` ใหม่แล้ว restart แอปทุกครั้งที่แก้โค้ด backend

## ความปลอดภัยของ Installation Wizard

`/install` **ไม่มีการยืนยันตัวตนใด ๆ** ก่อนติดตั้งเสร็จ (เหมือน `wp-admin/install.php` ของ WordPress) —
ใครก็ตามที่เปิด URL นี้ทันก่อนคุณ สามารถกรอกฐานข้อมูล/ตั้งรหัส Superadmin แทนคุณได้

- **ติดตั้งทันทีหลังอัปโหลดไฟล์** อย่าปล่อยแอปที่ยังไม่ติดตั้งไว้บนโดเมนสาธารณะนาน ๆ
- หลังติดตั้งสำเร็จ ตัวติดตั้งจะ**ล็อกตัวเองอัตโนมัติถาวร** (เช็คจากฐานข้อมูลว่ามี admin แล้ว) — ปลอดภัยที่จะปล่อย `/install` ไว้แบบนั้นต่อไป ไม่ต้องลบไฟล์ทิ้ง
- ถ้าอยากปิดเผื่อไว้อีกชั้น ลบโฟลเดอร์ `install-ui/` และ `src/routes/install.ts` ออกจาก build ได้หลังติดตั้งเสร็จ (ไม่บังคับ)
