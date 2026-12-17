# Task Manager — HTML + Node.js + SQLite + Docker

แอปพลิเคชันจัดการงาน (Task Manager) แบบ single-user สำหรับใช้งานบนเบราว์เซอร์
สร้างด้วย **Vanilla HTML/CSS/JS** ฝั่งหน้าเว็บ, **Node.js + Express** สำหรับ REST API,
**SQLite** เป็นฐานข้อมูลแบบไฟล์ และแพ็กด้วย **Docker / Docker Compose**

## ฟีเจอร์ (MVP)

- สร้าง อ่าน แก้ไข และลบรายการงาน
- งานมีชื่องาน รายละเอียด สถานะ (`todo`, `in_progress`, `done`) และวันครบกำหนด (`YYYY-MM-DD`)
- กรองงานตามสถานะ และเรียงตามวันครบกำหนดหรือวันที่สร้าง (asc/desc)
- หน้าเว็บ responsive ใช้งานบนมือถือได้ (mobile-first, ทดสอบที่ความกว้าง 375px)
- แสดง loading / empty / error states และแจ้งเตือนผลการทำงาน (toast)
- แสดง badge สีตามสถานะ และไฮไลต์งานที่เลยกำหนด
- REST API พร้อม validation, error handling และ parameterized queries
- รันผ่าน Docker พร้อม named volume เก็บไฟล์ SQLite ให้ข้อมูลอยู่รอดหลัง restart/recreate
- health check ที่ `GET /health` และ Docker `HEALTHCHECK`

## การตัดสินใจสำคัญของเวอร์ชันแรก

| หัวข้อ | ที่เลือก | เหตุผล |
| --- | --- | --- |
| ระบบล็อกอิน | **ไม่มีใน MVP** | ทุกคนที่เปิดหน้าเว็บใช้งานรายการงานชุดเดียวกัน เหมาะกับการรันบนเครื่องตัวเอง/ทีมเล็กในวงจำกัด เตรียมแผน `users` + `user_id` ไว้ในหัวข้ออนาคต |
| การลบงาน | **Hard delete** | ลบแถวจริงจากตาราง `tasks` ตรงไปตรงมา เหมาะกับ MVP (ดูข้อจำกัดเรื่องการกู้คืนด้านล่าง) |
| SQLite driver | **`better-sqlite3`** | API แบบ synchronous, เร็ว, มาพร้อม prebuilt binary ทั้ง glibc และ musl จึงไม่ต้องใช้ compiler ใน Docker |
| รูปแบบวันที่ | `due_date` เป็น `YYYY-MM-DD` หรือ `NULL` | ISO 8601 date ล้วน ตรวจสอบวันที่จริงได้ (ปฏิเสธ `2026-02-30`) เปรียบเทียบ/เรียงลำดับได้ตรง ๆ |
| Timestamps | `created_at`, `updated_at` เป็น `YYYY-MM-DD HH:MM:SS` UTC | ค่า default `CURRENT_TIMESTAMP` ของ SQLite ตรงกับตัวอย่าง response ในเช็กลิสต์ |
| ชุดทดสอบอัตโนมัติ | **ไม่มีในรอบนี้** | ใช้ manual test checklist (ดูหัวข้อ Testing) — โครงสร้างแยก `app.js` / `server.js` พร้อมให้เพิ่ม Vitest/Supertest ภายหลัง |
| CORS | ปิดโดย default | หน้าเว็บเสิร์ฟ same-origin จาก Express เดียวกัน เปิดเฉพาะเมื่อตั้ง `CORS_ORIGIN` |

## โครงสร้างโปรเจกต์

```text
.
├─ client/
│  ├─ index.html
│  ├─ css/style.css
│  └─ js/app.js
├─ server/
│  ├─ src/
│  │  ├─ app.js                 # สร้าง Express app (routes, static, error handler)
│  │  ├─ server.js              # entry point: listen + graceful shutdown
│  │  ├─ config.js              # อ่าน env และ resolve path
│  │  ├─ db.js                  # เปิด SQLite, PRAGMA, สร้าง schema อัตโนมัติ
│  │  ├─ routes/tasks.js        # REST endpoints
│  │  ├─ middleware/errorHandler.js
│  │  └─ utils/validate.js
│  ├─ data/.gitkeep             # ไฟล์ .db จริงถูก ignore
│  ├─ package.json
│  └─ package-lock.json
├─ Dockerfile
├─ docker-compose.yml
├─ .dockerignore
├─ .env.example
├─ .gitignore
├─ dev-checklist.md
└─ README.md
```

## เริ่มต้นใช้งาน

### ตัวเลือก A — Docker Compose (แนะนำ)

ต้องมี Docker และ Docker Compose

```bash
docker compose up --build
```

จากนั้นเปิด <http://localhost:3000>

- หยุดระบบ: `docker compose down` (ข้อมูลใน named volume `task_manager_data` ยังอยู่)
- หยุดและลบข้อมูลทั้งหมด: `docker compose down -v`
- ดู logs: `docker compose logs -f task-manager`
- ตรวจ health: `curl http://localhost:3000/health`

Container รันด้วยผู้ใช้ `node` (ไม่ใช่ root), เก็บ SQLite ที่ `/app/server/data/tasks.db`
บน named volume และมี `HEALTHCHECK` ยิง `/health` ทุก 30 วินาที

### ตัวเลือก B — รันบนเครื่อง (Local development)

ต้องมี Node.js 22 ขึ้นไป (ทดสอบบน Node 24) และ npm

```bash
cp .env.example .env
cd server
npm install
npm run dev      # nodemon (auto-reload)
# หรือ
npm start        # node src/server.js
```

เปิด <http://localhost:3000> — ไฟล์ฐานข้อมูลจะถูกสร้างอัตโนมัติที่ `server/data/tasks.db`

> `npm install` อาจแสดงคำเตือนเรื่อง install scripts ของ `better-sqlite3`
> ไม่ต้องกังวล แพ็กเกจใช้ prebuilt binary ที่มากับตัวอยู่แล้ว (ใน Docker ใช้ `--ignore-scripts`)

## Environment Configuration

คัดลอกจาก `.env.example` เป็น `.env` (ไฟล์ `.env` ถูก ignore ไม่ commit)
ค่าที่อ่านจาก environment variables จริงจะมีความสำคัญกว่าไฟล์ `.env`

| ตัวแปร | Default | คำอธิบาย |
| --- | --- | --- |
| `PORT` | `3000` | พอร์ตที่ Express รับฟัง |
| `DB_PATH` | `./data/tasks.db` | ตำแหน่งไฟล์ SQLite — path แบบ relative จะ resolve จากโฟลเดอร์ `server/` (ไม่ขึ้นกับ cwd) รับ absolute path ได้ |
| `NODE_ENV` | `development` | `development` หรือ `production` |
| `CORS_ORIGIN` | (ว่าง) | รายการ origin ที่อนุญาต คั่นด้วย comma เช่น `http://localhost:5173,https://app.example.com` — ว่าง = ปิด CORS (same-origin only) |

## ฐานข้อมูล SQLite

- เปิดใช้ `PRAGMA foreign_keys = ON` ทุกครั้งที่เชื่อมต่อ และ `journal_mode = WAL`
- สร้างตาราง/index อัตโนมัติตอนเริ่มเซิร์ฟเวอร์ (`CREATE TABLE IF NOT EXISTS` ใน `server/src/db.js`)
- ยังไม่มีระบบ migration (schema เวอร์ชันแรกสร้างจาก `db.js` โดยตรง)

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'done')),
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);
```

- `updated_at` ถูกเซ็ตเป็น `CURRENT_TIMESTAMP` ทุกครั้งที่ `PUT` หรือ `PATCH`
- Timestamp เป็น UTC; หน้าเว็บแปลงเป็นเวลา local เพื่อแสดงผล

### Backup / Restore (SQLite)

- **Backup (ตอน container รันอยู่)**: `docker compose exec task-manager node -e "const db=require('/app/server/node_modules/better-sqlite3')('/app/server/data/tasks.db'); db.backup('/app/server/data/backup.db').then(()=>process.exit(0))"` แล้ว `docker cp task-manager:/app/server/data/backup.db ./backup.db`
- **Restore**: `docker compose down` → คัดลอกไฟล์ backup ไปทับไฟล์ใน volume หรือรันแบบ local แล้วแทนที่ `server/data/tasks.db`
- ไฟล์ `*.db-wal` / `*.db-shm` เป็นของ WAL mode ไม่ต้อง commit และไม่ควรคัดลอกแยกโดยไม่หยุดเซิร์ฟเวอร์

## REST API

Base URL: `http://localhost:3000` — ทุก endpoint ใต้ `/api/tasks` รับ/ส่ง JSON

**รูปแบบ response ที่สม่ำเสมอ**

- สำเร็จ: `{ "data": ... }`
- ผิดพลาด: `{ "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }`
  (`details` มีเฉพาะกรณี validation error)

### Endpoints

| Method | Path | คำอธิบาย | Status ที่เป็นไปได้ |
| --- | --- | --- | --- |
| GET | `/health` | Health check | 200 |
| GET | `/api/tasks` | ดึงรายการงาน พร้อม filter/sort | 200 |
| GET | `/api/tasks/:id` | ดึงงานรายการเดียว | 200, 400, 404 |
| POST | `/api/tasks` | สร้างงานใหม่ | 201, 400 |
| PUT | `/api/tasks/:id` | แก้ไขงาน | 200, 400, 404 |
| PATCH | `/api/tasks/:id/status` | เปลี่ยนสถานะอย่างเดียว | 200, 400, 404 |
| DELETE | `/api/tasks/:id` | ลบงาน (hard delete) | 204, 400, 404 |

`id` ต้องเป็นจำนวนเต็มบวก มิฉะนั้นตอบ `400 Bad Request`

### Query params ของ `GET /api/tasks`

| Param | ค่า | Default |
| --- | --- | --- |
| `status` | `todo`, `in_progress`, `done` | แสดงทุกสถานะ (ค่าอื่น/intrusion ถูกเมินเป็นแสดงทั้งหมด) |
| `sort` | `created_at`, `due_date` | `created_at` |
| `order` | `asc`, `desc` | `desc` |

- งานที่ไม่มี `due_date` จะอยู่ท้ายสุดเสมอเมื่อเรียงตาม `due_date` (ทั้ง `asc` และ `desc`)
- ค่าที่ไม่รู้จักจะ fallback เป็นค่า default อย่างปลอดภัย (ไม่ทำให้เกิด SQL error)

### ตัวอย่าง

**สร้างงาน**

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "ออกแบบหน้า Dashboard",
    "description": "วางโครงหน้าเว็บและ CSS เบื้องต้น",
    "status": "todo",
    "due_date": "2026-03-25"
  }'
```

`201 Created` (มี `Location: /api/tasks/1`)

```json
{
  "data": {
    "id": 1,
    "title": "ออกแบบหน้า Dashboard",
    "description": "วางโครงหน้าเว็บและ CSS เบื้องต้น",
    "status": "todo",
    "due_date": "2026-03-25",
    "created_at": "2026-12-17 16:16:36",
    "updated_at": "2026-12-17 16:16:36"
  }
}
```

**ดึงรายการ + กรอง + เรียง**

```bash
curl "http://localhost:3000/api/tasks?status=todo&sort=due_date&order=asc"
```

**แก้ไขงาน (`PUT`)**

```bash
curl -X PUT http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{
    "title": "ออกแบบหน้า Dashboard v2",
    "description": "เพิ่มรายละเอียด",
    "status": "in_progress",
    "due_date": "2026-03-28"
  }'
```

- `title` จำเป็นต้องส่งมาเสมอ
- ฟิลด์อื่น (`description`, `status`, `due_date`) ถ้าไม่ส่งมาจะคงค่าเดิมไว้; ส่ง `null` (หรือ `""` สำหรับ `due_date`) เพื่อล้างค่า
- ตัวอย่างการเปลี่ยนสถานะ: `curl -X PATCH http://localhost:3000/api/tasks/1/status -H "Content-Type: application/json" -d '{"status":"done"}'`

**ลบงาน**

```bash
curl -i -X DELETE http://localhost:3000/api/tasks/1
# HTTP/1.1 204 No Content
```

**Validation error (400)**

```json
{
  "error": {
    "message": "ข้อมูลไม่ถูกต้อง",
    "details": [{ "field": "title", "message": "กรุณากรอกชื่องาน" }]
  }
}
```

**ไม่พบงาน (404)**

```json
{ "error": { "message": "ไม่พบงานรหัส 999" } }
```

**Error ภายใน (500)** — ตอบ `{ "error": { "message": "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" } }`
โดยรายละเอียดจริงถูก log ฝั่งเซิร์ฟเวอร์เท่านั้น ไม่ส่งให้ client

### Validation rules

| Field | กติกา |
| --- | --- |
| `title` | string, trim แล้วต้องไม่ว่าง, ยาวไม่เกิน 200 ตัวอักษร (บังคับใน POST/PUT) |
| `description` | string หรือ `null`, trim แล้วยาวไม่เกิน 2000 ตัวอักษร, `""` → `null` |
| `status` | ต้องเป็น `todo`, `in_progress`, `done` (POST default `todo`) |
| `due_date` | `null`, `""` หรือ string รูปแบบ `YYYY-MM-DD` ที่เป็นวันจริงในปฏิทิน |
| body | ต้องเป็น JSON object; JSON พังตอบ `400`; body ใหญ่เกิน 100kb ตอบ `413` |

## Frontend

- หน้าเดียว `client/index.html` + `client/css/style.css` + `client/js/app.js` (ไม่ใช้ framework หรือ build step)
- ฟอร์มเดียวใช้ทั้งเพิ่มและแก้ไขงาน (inline edit) — กด "แก้ไข" ที่การ์ดเพื่อโหลดข้อมูลเข้าฟอร์ม บนมือถือจะเลื่อนฟอร์มเข้ามาในจอ
- แต่ละการ์ดมี badge สถานะ, วันครบกำหนด (แสดง "เลยกำหนด" สีแดงถ้าเลยกำหนดและยังไม่เสร็จ), dropdown เปลี่ยนสถานะ, ปุ่มแก้ไข และปุ่มลบ (มี `confirm()` ก่อนลบ)
- แถบตัวกรองสถานะ + ตัวเลือกการเรียง + ปุ่ม "ล้างตัวกรอง" (แสดงเมื่อค่าไม่ใช่ default)
- State ครบ: spinner ระหว่างโหลด, empty state (แยกกรณียังไม่มีงาน vs ไม่พบงานตามตัวกรอง), error state พร้อมปุ่ม "ลองใหม่อีกครั้ง"
- ความปลอดภัย: สร้าง DOM ด้วย `textContent` / `<template>` ทั้งหมด ไม่มีการใส่ข้อมูลผู้ใช้ผ่าน `innerHTML`
- Responsive: mobile-first, เดี่ยวบนจอเล็ก, สองคอลัมน์ (ฟอร์ม sticky ด้านซ้าย) ที่ความกว้าง ≥ 960px

## Testing

รอบนี้ไม่มี automated test suite (ตัดสินใจไว้ในข้อ 1) แต่ได้ทดสอบด้วยมือและ browser automation ครบตามข้อ 10 ของเช็กลิสต์:

| รายการทดสอบ | ผล |
| --- | --- |
| สร้างงานโดย `title` ว่าง / ไม่ส่ง / ยาวเกิน 200 | 400 + `details` ชี้ field ถูกต้อง |
| สร้างงานด้วย `status` ไม่ถูกต้อง | 400 |
| `due_date` รูปแบบผิด (`18/03/2026`, `2026-03-18T10:00:00Z`, `2026-02-30`, `2026-13-01`, ตัวเลข) | 400 |
| JSON body พัง / body เป็น array | 400 |
| แก้ไขงานที่ไม่มีอยู่ (`PUT /api/tasks/999`) | 404 |
| เปลี่ยนสถานะงานที่ไม่มีอยู่ (`PATCH /api/tasks/999/status`) | 404 |
| ลบงานที่ไม่มีอยู่ / ลบซ้ำ | 404 |
| `id` ไม่ใช่จำนวนเต็มบวก (`/api/tasks/abc`) | 400 |
| filter `?status=` และ sort `?sort=due_date` พร้อม `order=asc` / `order=desc` (งานไม่มีกำหนดอยู่ท้ายเสมอ) | ผ่าน |
| SQL injection ผ่าน query params (`status=todo' OR 1=1--`, `sort=...; DROP TABLE`) | ถูก bind เป็น parameter / fallback ปลอดภัย ข้อมูลไม่เสียหาย |
| UI flow: เพิ่ม → แก้ไข → เปลี่ยนสถานะ → กรอง → เรียง → ลบ | ผ่าน (Playwright Chromium) |
| UI validation error, filtered empty state, network error + retry | ผ่าน |
| XSS: ชื่องาน/รายละเอียดเป็น `<img onerror>` / `<script>` | ถูกแสดงเป็นข้อความเท่านั้น ไม่ execute |
| UI บน desktop (1280px) และ mobile (375px, touch) | ผ่าน, ไม่มี horizontal overflow, ฟอร์ม stacked เหนือรายการ |
| `docker compose build` + `up` + `/health` | ผ่าน (healthy, รันด้วย user `node`) |
| restart container และ `docker compose down` → `up` แล้วข้อมูลยังอยู่ | ผ่าน (named volume `task_manager_data`) |
| CORS เปิดเฉพาะ origin ที่ตั้งใน `CORS_ORIGIN` | ผ่าน |
| `.env` ถูกอ่านและ path ของ DB resolve จาก `server/` | ผ่าน |

ตัวอย่างคำสั่ง curl สำหรับทดสอบซ้ำ (สมมติเซิร์ฟเวอร์รันที่ port 3000):

```bash
# title ว่าง -> 400
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" -d '{"title":"   "}'

# status ไม่ถูกต้อง -> 400
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" -d '{"title":"x","status":"blocked"}'

# due_date ผิดรูปแบบ -> 400
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" -d '{"title":"x","due_date":"2026-02-30"}'

# แก้ไข/ลบงานที่ไม่มี -> 404
curl -s -o /dev/null -w "%{http_code}\n" -X PUT http://localhost:3000/api/tasks/999 \
  -H "Content-Type: application/json" -d '{"title":"x"}'
curl -s -o /dev/null -w "%{http_code}\n" -X DELETE http://localhost:3000/api/tasks/999
```

หากต้องการเพิ่ม automated tests ภายหลัง แนะนำ **Vitest + Supertest** โดย import `server/src/app.js`
และชี้ `DB_PATH` ไปไฟล์ชั่วคราวต่อชุดทดสอบ (โครงสร้างแยก `app.js` กับ `server.js` เตรียมไว้แล้ว)

## Docker notes

- Base image: `node:24-alpine` (LTS ปัจจุบัน ตรงกับ Node ที่ใช้พัฒนา)
- ติดตั้ง dependencies ด้วย `npm ci --omit=dev --ignore-scripts` — `better-sqlite3` ใช้ prebuilt binary (`prebuilds/linuxmusl-x64.node`) จึงไม่ต้องติดตั้ง python/make/g++ ใน image
- คัดลอกเฉพาะ `client/` และ `server/src/` ไม่มี `node_modules` หรือไฟล์ `.db` ติดเข้า image (ดู `.dockerignore`)
- รันด้วย `USER node`; โฟลเดอร์ `/app/server/data` ถูก `chown` ให้ `node` ก่อน mount volume
- Named volume `task_manager_data` เก็บไฟล์ `tasks.db` (รวม `-wal`/`-shm`) → ข้อมูลอยู่รอดทั้ง `docker compose restart` และการสร้าง container ใหม่ (`docker compose down` แล้ว `up`)

## ข้อจำกัดของเวอร์ชันแรก

- **ไม่มีระบบผู้ใช้/ล็อกอิน** — ใครเข้าถึงเว็บได้ก็ดู/แก้/ลบงานทั้งหมดได้ ควรจำกัดการเข้าถึงในระดับ network (เช่น รันในเครื่อง/หลัง VPN) ห้ามเปิดสู่สาธารณะโดยไม่มี auth
- **Hard delete** — ลบแล้วกู้คืนผ่าน UI/API ไม่ได้ ต้องพึ่ง backup ของไฟล์ SQLite
- **ไม่มี migration tool** — schema สร้างด้วย `CREATE TABLE IF NOT EXISTS`; การเปลี่ยนโครงสร้างในอนาคตต้องจัดการเอง (เช่น เพิ่มคอลัมน์ด้วย `ALTER TABLE`)
- **ไม่มีการแบ่งหน้า (pagination)** — `GET /api/tasks` คืนทุกแถวที่ตรงเงื่อนไข เหมาะกับจำนวนงานระดับหลักร้อย–พัน
- **`PUT` ต้องส่ง `title` เสมอ** และไม่ใช่ partial update เต็มรูปแบบ (ฟิลด์อื่นที่ไม่ส่งจะคงค่าเดิม)
- **วันที่เป็น UTC ใน DB** — การแสดงผลเปลี่ยนเป็นเวลาท้องถิ่นที่เบราว์เซอร์; ยังไม่รองรับเขตเวลาของผู้ใช้ที่ต่างกันหรือ recurring tasks
- **ไม่มี automated test suite / CI** — ใช้ manual test checklist ข้างต้น
- **Single instance** — SQLite แบบไฟล์กับ WAL เหมาะกับ container เดียว ไม่ควร scale หลาย replica เขียนไฟล์เดียวกัน
- **ไม่มี rate limiting / http security headers** (เช่น Helmet) — พิจารณาเพิ่มเมื่อเปิดใช้งานจริง
- **ไม่มีการแจ้งเตือน** (อีเมล/LINE/เบราว์เซอร์) หรือไฟล์แนบ

## แผนพัฒนาในอนาคต

- ระดับความสำคัญ: `low`, `medium`, `high`
- ป้ายกำกับ (tags), project/category, งานย่อย (subtasks)
- ค้นหาด้วย keyword, pagination
- ระบบบัญชีผู้ใช้ + แยกข้อมูลตามผู้ใช้: เพิ่มตาราง `users` และคอลัมน์ `user_id INTEGER REFERENCES users(id)` ใน `tasks` (มี `PRAGMA foreign_keys = ON` เตรียมไว้แล้ว) พร้อม index `(user_id, status)` และ auth middleware
- แนบไฟล์, แจ้งเตือนก่อนถึงกำหนด, recurring tasks
- Dark mode, export/import, backup/restore อัตโนมัติ
- ย้ายจาก SQLite ไป PostgreSQL เมื่อมี concurrent users จำนวนมาก
- เพิ่ม Vitest + Supertest และ CI pipeline (lint, test, docker build)

## Git workflow

Repo นี้แยก commit ตามงานหลัก:

1. `chore: scaffold project config` — `.gitignore`, `.env.example`, `server/package*.json`, `config.js`
2. `feat(db): initialize SQLite schema` — `server/src/db.js`
3. `feat(api): add task CRUD endpoints with validation` — routes, middleware, app/server, validation utils
4. `feat(ui): add responsive vanilla JS task manager frontend` — `client/`
5. `build(docker): add Dockerfile and Compose stack` — Dockerfile, compose, `.dockerignore`
6. `docs: add README and update dev checklist` — README, `dev-checklist.md`

ไฟล์ที่ไม่ถูก commit: `node_modules/`, `.env`, `server/data/*.db*`
