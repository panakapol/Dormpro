# 🏠 ระบบจัดการหอพัก (Dorm Manager)

Mini Project สำหรับผู้เข้าอบรม nxt gen IT — Node.js/Express + **MongoDB Atlas** (ฐานข้อมูลถาวรจริง ไม่ใช่ไฟล์ในเครื่อง) + HTML/CSS/JS

## ตั้งค่าฐานข้อมูล MongoDB Atlas (ทำครั้งเดียว ใช้ได้ทั้ง local และ Render)

ระบบนี้เปลี่ยนจากเก็บไฟล์ JSON ในเครื่อง มาใช้ **MongoDB Atlas free tier** แทน เพื่อให้ข้อมูล **ไม่หายแม้
ปิดคอมพิวเตอร์ หรือ Render redeploy/restart** — ทำตามนี้ (ฟรี ไม่ต้องผูกบัตร):

1. สมัคร/ล็อกอิน [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas/register) ด้วยบัญชี Google/GitHub
2. สร้าง **Free Cluster** (เลือก M0 Free, region ใกล้ไทย เช่น Singapore)
3. เมนู **Database Access** → Add New Database User → ตั้ง username/password (จดไว้)
4. เมนู **Network Access** → Add IP Address → เลือก **Allow Access from Anywhere** (`0.0.0.0/0`)
   (จำเป็น เพราะ Render จะเชื่อมต่อมาจาก IP ที่ไม่แน่นอน)
5. เมนู **Database** → กด **Connect** → **Drivers** → คัดลอก connection string จะได้ประมาณนี้:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. แทนที่ `<username>` `<password>` ด้วยของจริง แล้วเติม `/dorm_manager` ต่อท้าย domain (ชื่อฐานข้อมูล) ให้ได้แบบนี้:
   ```
   mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/dorm_manager?retryWrites=true&w=majority
   ```

## รันในเครื่อง (Local)

```bash
cp .env.example .env
# แก้ไฟล์ .env ใส่ connection string จริงจากขั้นตอนด้านบน
npm install
npm start
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` — เช็คหลังบ้าน: `http://localhost:3000/api/health`

## Deploy บน Render (ให้เข้าถึงได้จริง + ข้อมูลไม่หาย)

1. Push โค้ดขึ้น GitHub (ไฟล์ `.env` จะไม่ถูกอัปเพราะอยู่ใน `.gitignore` แล้ว — ปลอดภัย)
2. เข้า [render.com](https://render.com) → **New +** → **Web Service** → เชื่อมกับ repo ของคุณ
3. ตั้งค่า:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. เลื่อนลงไปที่ **Environment Variables** → กด **Add Environment Variable**:
   - Key: `DATABASE_URL`
   - Value: connection string ของ MongoDB Atlas (ตัวเดียวกับใน `.env`)
5. กด **Deploy** — รอสักครู่จะได้ URL สาธารณะ

เพราะข้อมูลตอนนี้อยู่บน MongoDB Atlas (ไม่ใช่ disk ของ Render) **ข้อมูลจะไม่หายแม้ Render restart/redeploy
หรือปิดคอมพิวเตอร์ของคุณเอง** เพราะ Atlas เป็นเซิร์ฟเวอร์แยกต่างหากที่รันอยู่ตลอดเวลา ไม่เกี่ยวกับเครื่อง
คุณหรือ instance ของ Render เลย

## แก้ปัญหา "Failed to fetch" / กดปุ่มแล้วไม่มีอะไรเกิดขึ้น

ข้อความนี้แปลว่าเบราว์เซอร์เชื่อมต่อ backend ไม่ได้เลย เช็คตามนี้:

1. **ต้องเปิดผ่าน URL ของเซิร์ฟเวอร์** (`http://localhost:3000` หรือ URL ที่ Render ให้มา) ไม่ใช่ดับเบิลคลิกไฟล์ `index.html` โดยตรง
2. **local:** ต้องมี terminal ที่รัน `npm start` ค้างอยู่ตลอดเวลาที่ใช้งาน
3. **ยังต่อ MongoDB ไม่ได้:** เช็ค terminal/Render Logs ถ้าเห็น `ไม่พบ DATABASE_URL` หรือ error การเชื่อมต่อ
   ให้กลับไปเช็คขั้นตอน "ตั้งค่าฐานข้อมูล MongoDB Atlas" ด้านบน โดยเฉพาะ Network Access ต้องเป็น
   `0.0.0.0/0` และ username/password ในไฟล์ .env / Render Environment Variables ต้องตรงกับที่สร้างไว้จริง

## ถังขยะ & รีเซ็ตระบบ

- ทุกการ "ลบ" (ห้อง/ผู้เช่า/บิล/ชั้น) จะไม่ลบถาวรทันที แต่ย้ายไปเก็บใน **ถังขยะ** (ดูได้ในหน้า "ตั้งค่า")
  กู้คืนได้ภายใน **7 วัน** หลังจากนั้นระบบจะลบถาวรอัตโนมัติ
- ปุ่ม **"รีเซ็ตระบบทั้งหมด"** ในหน้าตั้งค่า (เขตอันตราย) ใช้ล้างข้อมูลทุกอย่างกลับไปเริ่มตั้งค่าใหม่ตั้งแต่ต้น
  ต้องยืนยัน 2 ครั้งก่อนดำเนินการ เพราะย้อนกลับไม่ได้

## โครงสร้างโปรเจกต์

```
dorm-app/
├── server.js           # Express entry point (ต่อ MongoDB ก่อนเปิดรับ request)
├── db.js                # เชื่อมต่อ MongoDB Atlas + ค่าเริ่มต้น + helper ถังขยะ
├── .env.example         # ตัวอย่างไฟล์ตั้งค่า connection string (คัดลอกเป็น .env)
├── routes/               # settings, rooms(+floors), tenants, payments, dashboard, receipt, trash, system
├── public/
│   ├── index.html        # หน้าต้อนรับ
│   ├── dashboard.html    # ภาพรวม
│   ├── rooms.html        # จัดการชั้น/ห้อง
│   ├── tenants.html      # จัดการผู้เช่า
│   ├── payments.html     # บิล/ชำระเงิน
│   ├── settings.html     # ตั้งค่า + ถังขยะ + รีเซ็ตระบบ
│   ├── receipt.html      # ใบเสร็จ (พิมพ์ได้)
│   ├── css/styles.css
│   └── js/                # แยกไฟล์ตามหน้า + shared (api.js, common.js, nav.js, theme.js)
└── SYSTEM_SPEC.md         # JSON Schema + API Endpoints ฉบับเต็ม
```

## เกี่ยวกับระบบ Login

โจทย์ระบุว่า "ไม่บังคับ" ให้มีระบบสมัครสมาชิก/เข้าสู่ระบบ และกำหนดให้มีผู้ใช้เพียง 1 คน (เจ้าของหอพัก)
โปรเจกต์นี้จึง**ไม่ทำระบบ login** เพื่อความง่ายและตรงตามขอบเขตที่กำหนด หน้า `settings.html` ทำหน้าที่เป็น
"ศูนย์ตั้งค่า" แทน ไม่ใช่หน้า login

## หมายเหตุเรื่องค่าปรับจ่ายช้า

ระบบให้เจ้าของหอพักกำหนดจำนวนวันผ่อนผันและอัตราค่าปรับเองได้ในหน้าตั้งค่า (ค่าเริ่มต้น 7 วัน / 100 บาทต่อวัน
ตามที่ระบุมา) เงื่อนไขนี้เป็นนโยบายทางธุรกิจที่ควรระบุไว้ในสัญญาเช่าที่เซ็นกับผู้เช่าให้ชัดเจนตั้งแต่ต้น
Claude ไม่ใช่นักกฎหมายและซอฟต์แวร์นี้ไม่ได้ตรวจสอบความถูกต้องตามกฎหมายของอัตราค่าปรับให้ — หากต้องการ
ความชัดเจนด้านกฎหมายสัญญาเช่า/ค่าปรับ ควรปรึกษาผู้เชี่ยวชาญหรืออ้างอิงประกาศคณะกรรมการว่าด้วยสัญญา
เรื่องให้ธุรกิจการให้เช่าที่พักอาศัยเป็นธุรกิจที่ควบคุมสัญญา

