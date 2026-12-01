# นิทรรศการเสมือนจริง เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7

ระบบนิทรรศการเสมือนจริงแบบ 3 มิติ พร้อมผู้ช่วยนำชมอัจฉริยะ รองรับ 3 ภาษา (ไทย / อังกฤษ / จีน)
ออกแบบให้ deploy ด้วย Docker บนเซิร์ฟเวอร์ภายในของหน่วยงาน

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React 18 + TypeScript + Vite + Three.js + Redux Toolkit + i18next + PWA |
| Backend | Node.js + Express + TypeScript + Knex |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| AI | BytePlus ModelArk (Doubao/Skylark) — OpenAI-compatible chat completions |
| Deploy | Docker Compose + Nginx reverse proxy |

---

## เริ่มต้นใช้งาน (Development)

### 1. ฐานข้อมูล
```bash
docker run -d --name jbics-pg -e POSTGRES_USER=jbics -e POSTGRES_PASSWORD=jbics -e POSTGRES_DB=jbics -p 5432:5432 postgres:16-alpine
```

```bash
docker run -d --name jbics-redis -p 6379:6379 redis:7-alpine
```

### 2. Backend
```bash
cd backend && cp .env.example .env && npm install && npm run migrate && npm run seed && npm run dev
```

API จะขึ้นที่ http://localhost:5000 — ตรวจสถานะได้ที่ `/api/health`

### 3. Frontend
```bash
cd frontend && npm install && npm run dev
```

เปิด http://localhost:5173 (Vite proxy `/api` ไปที่ backend ให้อัตโนมัติ)

---

## โครงสร้างโปรเจกต์

```
J-bics/
├── backend/
│   ├── src/
│   │   ├── config/        # env, logger, db (knex), redis cache
│   │   ├── middleware/     # error handling, rate limit, cache, request context
│   │   ├── controllers/    # exhibition, chat, misc (translations + analytics)
│   │   ├── services/       # exhibition, translation, byteplus, chat, analytics
│   │   ├── routes/         # REST endpoints
│   │   ├── utils/          # response envelope, AppError
│   │   ├── app.ts          # express app
│   │   └── index.ts        # entry + graceful shutdown
│   ├── migrations/         # schema (knex)
│   └── seeds/              # ข้อมูลตัวอย่าง 3 ภาษา
├── frontend/
│   ├── src/
│   │   ├── scenes/         # SceneManager, FirstPersonControls, HotspotLayer (Three.js)
│   │   ├── components/     # UI overlay ทั้งหมด
│   │   ├── pages/          # HomePage, ViewerPage
│   │   ├── store/          # Redux slices: exhibition, chat, tour
│   │   ├── services/       # API client
│   │   ├── locales/        # th / en / zh
│   │   └── hooks/          # useScene
│   └── public/             # models/, images/, icons/
├── deploy/                 # nginx reverse proxy, certs/, media/
└── docker-compose.yml
```

---

## API Endpoints

ทุก response ห่อในรูปแบบเดียวกัน: `{ success: true, data }` หรือ `{ success: false, error: { code, message } }`
ภาษาเลือกได้ผ่าน header `X-Language` หรือ query `?lang=th|en|zh`

| Method | Path | คำอธิบาย |
|---|---|---|
| GET | `/api/health` | สถานะ DB / Redis / AI |
| GET | `/api/exhibitions` | รายการนิทรรศการที่เผยแพร่แล้ว |
| GET | `/api/exhibitions/:id` | รายละเอียด + ห้องทั้งหมด + รายชื่อชั้น |
| GET | `/api/exhibitions/:id/hotspots` | hotspot ทุกจุด (โหลดครั้งเดียวตอนเข้า 3D) |
| GET | `/api/rooms/:id` | รายละเอียดห้อง |
| GET | `/api/rooms/:id/exhibits` | ชิ้นงานในห้อง |
| GET | `/api/exhibits/:id` | ชิ้นงาน + hotspot + ชิ้นงานที่เกี่ยวข้อง |
| GET | `/api/exhibits/search?q=` | ค้นหาชิ้นงาน (ค้นทั้งคำแปล) |
| GET | `/api/hotspots/:id` | hotspot เดี่ยว |
| GET | `/api/tours` | ทัวร์นำชมทั้งหมด |
| GET | `/api/tours/:id` | ทัวร์ + ลำดับจุดแวะพร้อมข้อมูลห้อง/ชิ้นงาน |
| GET | `/api/tours/:id/next-step?step=` | จุดถัดไปในทัวร์ |
| POST | `/api/chat/message` | ส่งข้อความหาผู้ช่วย AI (จำกัด 10 ครั้ง/นาที) |
| GET | `/api/chat/history/:session_id` | ประวัติสนทนา |
| DELETE | `/api/chat/history/:session_id` | ล้างประวัติ |
| GET | `/api/chat/suggestions` | คำถามแนะนำตามบริบท (ไม่เรียก AI) |
| GET | `/api/translations/:language` | คำแปลทั้งภาษา |
| POST | `/api/analytics/track` | บันทึกพฤติกรรมผู้เข้าชม (ส่งเป็น batch ได้) |
| GET | `/api/analytics/summary?days=30` | สรุปสถิติผู้เข้าชม |

---

## การตั้งค่า BytePlus AI

ระบบเรียก API แบบ OpenAI-compatible (`POST {BYTEPLUS_API_URL}` พร้อม `Authorization: Bearer <key>`)
ตั้งค่าใน `backend/.env`:

```
BYTEPLUS_API_URL=https://ark.ap-southeast.bytepluses.com/api/v3/chat/completions
BYTEPLUS_API_KEY=<api key>
BYTEPLUS_MODEL=<endpoint id หรือชื่อโมเดล>
```

**ถ้ายังไม่ตั้งค่า ระบบยังทำงานได้ปกติ** — แชทจะตอบด้วยข้อความสำรอง (fallback) แทนการล้ม

การควบคุมต้นทุน:
- rate limit 10 ครั้ง/นาที/IP บน endpoint แชท
- cache คำตอบใน Redis 6 ชั่วโมง (คำถามแรกของแต่ละ session ที่เหมือนกันจะไม่เสียค่า API ซ้ำ)
- คำถามแนะนำ (`/api/chat/suggestions`) ตอบจากตารางในโค้ด ไม่เรียก API

---

## Knowledge Base (คลังคำถาม-คำตอบ) และการปฏิเสธคำถามนอกเรื่อง

ผู้ช่วย AI จะ**ปฏิเสธคำถามที่ไม่เกี่ยวข้องกับนิทรรศการแบบตายตัว** (ไม่เรียก AI เลย ไม่เสี่ยงหลอน) โดยก่อนตอบทุกครั้งระบบจะค้นหาว่าคำถามนั้นเกี่ยวข้องกับ:

1. **Knowledge Base** ที่คุณสร้างไว้ (ตาราง `knowledge_entries`)
2. ชิ้นงาน/ห้องในนิทรรศการ (ค้นจากฐานข้อมูลเดิมโดยอัตโนมัติ)
3. ห้อง/ชิ้นงานที่ผู้ชมกำลังดูอยู่ตอนนั้น (ถือว่ามีบริบทพอให้ตอบได้เสมอ)

**ถ้าไม่พบเนื้อหาที่เกี่ยวข้องเลยทั้ง 3 ข้อ → ตอบปฏิเสธทันทีโดยไม่เรียก BytePlus** (ประหยัดค่า API ด้วย)
ถ้าพบ → ส่งเฉพาะเนื้อหาที่เกี่ยวข้องให้ AI ใช้ตอบ พร้อมกำชับห้ามใช้ความรู้นอกเหนือจากที่ให้ไป

### เพิ่ม/แก้ไขเนื้อหา Knowledge Base ผ่าน CSV

1. เปิด [backend/knowledge/knowledge-template.csv](backend/knowledge/knowledge-template.csv) ด้วย Excel/Google Sheets (เลือก encoding UTF-8 ตอนเปิด/บันทึก)
2. แต่ละแถว = 1 คำถาม-คำตอบ มีคอลัมน์:

   | คอลัมน์ | คำอธิบาย |
   |---|---|
   | `category` | หมวดหมู่ (ไม่บังคับ ใส่เพื่อจัดกลุ่มดูง่าย) |
   | `exhibition_slug` | เว้นว่าง = ใช้ได้กับทุกนิทรรศการ, หรือใส่ slug เช่น `kpi-democracy` เพื่อผูกกับนิทรรศการเดียว |
   | `question_th`, `answer_th` | **จำเป็นต้องมี** |
   | `question_en`, `answer_en`, `question_zh`, `answer_zh` | ไม่บังคับ (ถ้าไม่ใส่ ระบบ fallback ไปใช้ภาษาไทยแทน) |
   | `keywords` | คำสำคัญคั่นด้วยเว้นวรรค ช่วยจับคู่คำถามที่ใช้คำต่างจากคำถามต้นแบบ |
   | ข้อความที่มีจุลภาค | ต้องครอบด้วย `"..."` (มาตรฐาน CSV) |

3. บันทึกเป็น CSV (UTF-8) แล้วนำเข้า:

```bash
docker cp path/to/your-file.csv jbics-backend-1:/app/knowledge.csv
docker exec jbics-backend-1 node dist/src/scripts/importKnowledge.js /app/knowledge.csv
```

(ถ้ารันนอก Docker ตอน dev: `npm run import:knowledge -- ./knowledge/your-file.csv` จากโฟลเดอร์ `backend/`)

นำเข้าซ้ำได้ปลอดภัย — แถวที่มี `exhibition_slug` + `question_th` ตรงกับที่มีอยู่แล้วจะถูก**อัปเดตทับ** ไม่สร้างซ้ำ

### ปรับความ "หลวม/เข้ม" ของการจับคู่

ตั้งค่า `KNOWLEDGE_MATCH_THRESHOLD` ใน `.env` (ค่าเริ่มต้น `0.12`, ช่วง 0–1) — ค่ายิ่งต่ำยิ่งจับคู่ง่าย (ตอบได้กว้างขึ้น แต่เสี่ยงหลุดตอบนอกเรื่องมากขึ้น) ยิ่งสูงยิ่งเข้มงวด (ปฏิเสธง่ายขึ้น)

---

## Deploy บนเซิร์ฟเวอร์หน่วยงาน

```bash
cp .env.example .env
```

แก้ `.env` (อย่างน้อยต้องตั้ง `PGPASSWORD`, `CORS_ORIGINS`, และค่า BytePlus) แล้ว:

```bash
docker compose up -d --build
```

ครั้งแรกให้ตั้ง `RUN_SEED=true` ใน `.env` เพื่อใส่ข้อมูลตัวอย่าง แล้วเปลี่ยนกลับเป็น `false`

**ใบรับรอง SSL**: วาง `fullchain.pem` และ `privkey.pem` ไว้ใน `deploy/certs/`
ถ้ายังไม่มีใบรับรอง ให้แก้ `deploy/nginx-proxy.conf` — คอมเมนต์บรรทัด `return 301 https://...`
แล้วเปิด `location /` ใน server block ของ port 80 แทน

**ไฟล์สื่อขนาดใหญ่** (โมเดล .glb, รูปภาพ, เสียง): วางใน `deploy/media/` แล้วอ้างอิงเป็น `/media/<ชื่อไฟล์>`
Nginx จะเสิร์ฟให้พร้อม cache 30 วัน — ไม่ต้อง build frontend ใหม่เวลาเปลี่ยนเนื้อหา

คำสั่งที่ใช้บ่อย:

```bash
docker compose logs -f backend
```

```bash
docker compose exec postgres pg_dump -U jbics jbics > backup-$(date +%F).sql
```

```bash
docker compose up -d --build frontend backend
```

---

## หมายเหตุการพัฒนา

- **ยังไม่มีโมเดล 3D จริง**: `SceneManager` จะสร้างห้องจำลอง (พื้น + ผนัง + ไฟ) จากพิกัดในตาราง `rooms`
  ให้เดินสำรวจได้ทันที เมื่อได้ไฟล์ `.glb` จริงแล้วให้ใส่ URL ในคอลัมน์ `exhibitions.floor_plan_url`
- **คำแปล**: เก็บในตาราง `translations` (entity_type + entity_id + language + field)
  ถ้าไม่มีคำแปลของภาษานั้น ระบบจะ fallback ไปใช้ค่าในคอลัมน์หลัก (ภาษาไทย)
- **คุณภาพภาพอัตโนมัติ**: ถ้าเฟรมเรตต่ำกว่า 25 FPS ระบบจะลดคุณภาพลงหนึ่งขั้นให้เอง
- **ออฟไลน์**: PWA cache โมเดล/เท็กซ์เจอร์แบบ cache-first และข้อมูล API แบบ network-first
