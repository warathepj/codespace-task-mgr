## Dev Checklist: Task Manager ด้วย HTML + Node.js + SQLite + Docker

### 1) กำหนดขอบเขต MVP
- [x] ผู้ใช้สร้าง แก้ไข ลบ และดูรายการงานได้
- [x] งานมีชื่อ รายละเอียด สถานะ และวันครบกำหนด
- [x] สถานะพื้นฐาน: `todo`, `in_progress`, `done`
- [x] กรองงานตามสถานะได้
- [x] เรียงตามวันครบกำหนดหรือวันที่สร้างได้
- [x] รองรับการใช้งานผ่านเบราว์เซอร์บนมือถือเบื้องต้น
- [x] กำหนดชัดเจนว่าจะมีระบบล็อกอินหรือไม่ในเวอร์ชันแรก

### 2) เลือกโครงสร้างโปรเจกต์
- [x] ใช้ Node.js + Express สำหรับ REST API
- [x] ใช้ SQLite เป็นฐานข้อมูลแบบไฟล์
- [x] ใช้ HTML, CSS และ JavaScript แบบ Vanilla สำหรับหน้าเว็บ
- [x] ใช้ Docker และ Docker Compose เพื่อรันระบบ
- [x] แยกโค้ด frontend, backend, database และ config ให้ชัดเจน

ตัวอย่างโครงสร้าง:
```text
task-manager/
├─ client/
│  ├─ index.html
│  ├─ css/
│  │  └─ style.css
│  └─ js/
│     └─ app.js
├─ server/
│  ├─ src/
│  │  ├─ app.js
│  │  ├─ db.js
│  │  ├─ routes/
│  │  │  └─ tasks.js
│  │  └─ middleware/
│  │     └─ errorHandler.js
│  ├─ data/
│  │  └─ .gitkeep
│  ├─ package.json
│  └─ package-lock.json
├─ Dockerfile
├─ docker-compose.yml
├─ .dockerignore
├─ .gitignore
├─ .env.example
└─ README.md
```

### 3) ออกแบบฐานข้อมูล SQLite
- [x] สร้างไฟล์ฐานข้อมูล เช่น `server/data/tasks.db`
- [x] เปิด foreign keys ทุกครั้งที่เชื่อมต่อ SQLite
- [x] สร้างตาราง `tasks`
- [x] เพิ่ม index สำหรับฟิลด์ที่ใช้ค้นหาหรือกรองบ่อย
- [x] เตรียม migration หรือ schema initialization เพื่อสร้างตารางอัตโนมัติ

ตัวอย่างตาราง `tasks`:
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
```

- [x] ตัดสินใจรูปแบบวันที่ให้ชัดเจน เช่น ISO 8601 `2026-03-18`
- [x] กำหนดว่าจะลบจริง (hard delete) หรือเก็บสถานะลบ (soft delete)
- [x] หากมีผู้ใช้หลายคนในอนาคต ให้เตรียม `users` และ `user_id` ไว้ในแผน

### 4) ตั้งค่า Backend
- [x] สร้าง Node.js project ด้วย `npm init`
- [x] ติดตั้ง dependencies หลัก
```bash
npm install express sqlite3 dotenv cors
npm install --save-dev nodemon
```
- [x] ตั้งค่า script สำหรับ development และ production
```json
{
  "scripts": {
    "dev": "nodemon src/app.js",
    "start": "node src/app.js"
  }
}
```
- [x] เปิดใช้ `express.json()` สำหรับรับ JSON body
- [x] เปิด CORS เฉพาะ origin ที่ต้องใช้
- [x] เสิร์ฟไฟล์ static จาก `client/` หรือแยก frontend server ตามความเหมาะสม
- [x] ทำ global error handler
- [x] ทำ endpoint health check เช่น `GET /health`

### 5) ออกแบบ REST API
- [x] `GET /api/tasks` — ดึงงานทั้งหมด
- [x] `GET /api/tasks/:id` — ดึงงานรายรายการ
- [x] `POST /api/tasks` — สร้างงาน
- [x] `PUT /api/tasks/:id` — แก้ไขข้อมูลงาน
- [x] `PATCH /api/tasks/:id/status` — เปลี่ยนสถานะงาน
- [x] `DELETE /api/tasks/:id` — ลบงาน
- [x] รองรับ query params เช่น `?status=todo&sort=due_date&order=asc`
- [x] ส่ง HTTP status code ให้เหมาะสม
- [x] ส่งรูปแบบ response ให้สม่ำเสมอ

ตัวอย่าง `POST /api/tasks`:
```json
{
  "title": "ออกแบบหน้า Dashboard",
  "description": "วางโครงหน้าเว็บและ CSS เบื้องต้น",
  "status": "todo",
  "due_date": "2026-03-25"
}
```

ตัวอย่าง response:
```json
{
  "data": {
    "id": 1,
    "title": "ออกแบบหน้า Dashboard",
    "description": "วางโครงหน้าเว็บและ CSS เบื้องต้น",
    "status": "todo",
    "due_date": "2026-03-25",
    "created_at": "2026-03-18 09:00:00",
    "updated_at": "2026-03-18 09:00:00"
  }
}
```

### 6) Validation และ Error Handling
- [x] `title` ต้องไม่ว่าง
- [x] จำกัดความยาว title เช่น ไม่เกิน 200 ตัวอักษร
- [x] ตรวจสอบว่า `status` อยู่ในค่าที่ยอมรับได้
- [x] ตรวจสอบรูปแบบ `due_date`
- [x] ตอบกลับ `400 Bad Request` เมื่อข้อมูลไม่ถูกต้อง
- [x] ตอบกลับ `404 Not Found` เมื่องานไม่มีอยู่
- [x] ตอบกลับ `500 Internal Server Error` โดยไม่เปิดเผย error ภายใน
- [x] ใช้ parameterized queries ทุกครั้ง ป้องกัน SQL injection
- [x] หลีกเลี่ยงการนำข้อความจากผู้ใช้ไปแสดงด้วย `innerHTML` โดยตรง เพื่อลด XSS

### 7) พัฒนา Frontend
- [x] สร้างหน้า `index.html`
- [x] มีฟอร์มเพิ่มงาน
- [x] มี input: ชื่องาน, รายละเอียด, สถานะ, วันครบกำหนด
- [x] แสดงรายการงานเป็น card หรือ table
- [x] แสดงสีหรือ badge ตามสถานะ
- [x] มีปุ่มแก้ไข ลบ และเปลี่ยนสถานะ
- [x] มี filter สถานะ
- [x] มีปุ่มล้าง filter หรือแสดงทั้งหมด
- [x] แสดง loading state ระหว่างเรียก API
- [x] แสดง empty state เมื่อยังไม่มีงาน
- [x] แสดงข้อความ error ที่เข้าใจง่าย
- [x] ใช้ `fetch()` เชื่อมต่อกับ API
- [x] รองรับ responsive layout เบื้องต้น

ลำดับการทำงานของหน้าเว็บ:
```text
เปิดหน้าเว็บ
  → เรียก GET /api/tasks
  → แสดงรายการงาน
  → ผู้ใช้เพิ่ม/แก้ไข/ลบงาน
  → เรียก API ที่เกี่ยวข้อง
  → โหลดรายการใหม่หรืออัปเดตเฉพาะรายการ
```

### 8) Dockerize แอปพลิเคชัน
- [x] สร้าง `Dockerfile`
- [x] ใช้ Node.js image รุ่น LTS
- [x] ติดตั้ง dependencies ด้วย `npm ci`
- [x] ตั้งค่า `NODE_ENV=production`
- [x] เปิด port ของแอป เช่น 3000
- [x] ใช้ volume สำหรับเก็บไฟล์ SQLite เพื่อป้องกันข้อมูลหายเมื่อ container ถูกสร้างใหม่
- [x] สร้าง `.dockerignore` เพื่อลดขนาด image

ตัวอย่าง `.dockerignore`:
```text
node_modules
npm-debug.log
.git
.env
server/data/*.db
```

ตัวอย่าง `Dockerfile`:
```dockerfile
FROM node:22-alpine

WORKDIR /app

COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "server/src/app.js"]
```

ตัวอย่าง `docker-compose.yml`:
```yaml
services:
  task-manager:
    build: .
    container_name: task-manager
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
      PORT: 3000
      DB_PATH: /app/server/data/tasks.db
    volumes:
      - task_manager_data:/app/server/data
    restart: unless-stopped

volumes:
  task_manager_data:
```

### 9) Environment Configuration
- [x] สร้าง `.env.example`
- [x] ไม่ commit ไฟล์ `.env`
- [x] อ่าน config ผ่าน environment variables
- [x] กำหนดค่า default ที่ปลอดภัยสำหรับ local development

ตัวอย่าง:
```env
PORT=3000
DB_PATH=./data/tasks.db
NODE_ENV=development
```

### 10) Testing
- [x] ทดสอบสร้างงานโดย title ว่าง
- [x] ทดสอบสร้างงานด้วย status ที่ไม่ถูกต้อง
- [x] ทดสอบแก้ไขงานที่ไม่มีอยู่
- [x] ทดสอบลบงานที่ไม่มีอยู่
- [x] ทดสอบ filter ตาม status
- [x] ทดสอบวันครบกำหนดหลายรูปแบบ
- [x] ทดสอบ UI บน desktop และ mobile
- [x] ทดสอบ build และ run ผ่าน Docker
- [x] ทดสอบ restart container แล้วข้อมูล SQLite ยังอยู่
- [ ] เพิ่ม API tests ด้วย Jest/Vitest และ Supertest หากต้องการความมั่นใจมากขึ้น

### 11) Git และเอกสาร
- [x] สร้าง Git repository
- [x] เพิ่ม `.gitignore`
- [x] ไม่ commit `node_modules`, `.env`, และไฟล์ฐานข้อมูลจริง
- [x] แยก commit ตามงาน เช่น database, API, UI, Docker
- [x] เขียน README ครอบคลุมขั้นตอนติดตั้งและการรัน
- [x] บันทึก API endpoints และตัวอย่าง request/response
- [x] ระบุข้อจำกัดของเวอร์ชันแรก

ตัวอย่างคำสั่งใน README:
```bash
docker compose up --build
```

จากนั้นเปิด:
```text
http://localhost:3000
```

### 12) ลำดับแนะนำในการลงมือทำ
1. [x] สร้าง project และ Git repository
2. [x] สร้าง schema SQLite และทดสอบ query
3. [x] ทำ API `GET /api/tasks` และ `POST /api/tasks`
4. [x] ทำหน้า HTML สำหรับแสดงและเพิ่มงาน
5. [x] ทำแก้ไข ลบ และเปลี่ยนสถานะ
6. [x] เพิ่ม validation, error handling และ filtering
7. [x] ทำ Dockerfile กับ Docker Compose
8. [x] ทดสอบ persistence ของ SQLite volume
9. [x] เขียน README และเก็บรายละเอียดการติดตั้ง
10. [ ] ค่อยเพิ่มฟีเจอร์ เช่น login, tags, priority, search, recurring tasks และ notifications

### 13) ฟีเจอร์ต่อยอดหลัง MVP
- [ ] ระดับความสำคัญ: low, medium, high
- [ ] ป้ายกำกับหรือ tag
- [ ] ค้นหางานด้วย keyword
- [ ] แบ่งงานเป็น project หรือ category
- [ ] บัญชีผู้ใช้และการแยกข้อมูลงานตามผู้ใช้
- [ ] งานย่อย (subtasks)
- [ ] แนบไฟล์
- [ ] แจ้งเตือนก่อนถึงกำหนด
- [ ] Dark mode
- [ ] Backup/restore ไฟล์ SQLite
- [ ] ย้ายจาก SQLite ไป PostgreSQL เมื่อมี concurrent users มากขึ้น
