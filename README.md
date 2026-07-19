# 🏠 ระบบจัดการหอพัก (Dorm Manager)

Mini Project สำหรับผู้เข้าอบรม nxt gen IT — Node.js/Express + lowdb (JSON file) + HTML/CSS/JS

## รันในเครื่อง (Local)

```bash
npm install
npm start
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

เช็คหลังบ้าน: `http://localhost:3000/api/health` ควรเห็น `{"status":"ok"}`

## โครงสร้างโปรเจกต์

```
dorm-app/
├── server.js           # Express entry point
├── db.js                # lowdb setup + ค่าเริ่มต้น
├── data/db.json         # ไฟล์เก็บข้อมูลจริง (สร้างอัตโนมัติ)
├── routes/               # settings, rooms(+floors), tenants, payments, dashboard, receipt
├── public/
│   ├── index.html        # หน้าต้อนรับ
│   ├── dashboard.html    # ภาพรวม
│   ├── rooms.html        # จัดการชั้น/ห้อง
│   ├── tenants.html      # จัดการผู้เช่า
│   ├── payments.html     # บิล/ชำระเงิน
│   ├── settings.html     # ตั้งค่า
│   ├── receipt.html      # ใบเสร็จ (พิมพ์ได้)
│   ├── css/styles.css
│   └── js/                # แยกไฟล์ตามหน้า + shared (api.js, common.js, nav.js, theme.js)
└── SYSTEM_SPEC.md         # JSON Schema + API Endpoints ฉบับเต็ม
```

## Deploy บน Render

1. Push โค้ดขึ้น GitHub repository
2. เข้า [render.com](https://render.com) → **New +** → **Web Service**
3. เชื่อมกับ repo ของคุณ
4. ตั้งค่า:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. กด **Deploy** — รอสักครู่จะได้ URL สาธารณะ

> ⚠️ **ข้อควรรู้:** Render free tier มี disk แบบ ephemeral (ข้อมูลอาจหายเมื่อ redeploy/restart
> instance) เพราะฉะนั้นเหมาะกับการ "สาธิต" ระบบ แต่ถ้าจะใช้เก็บข้อมูลจริงระยะยาว ควรย้ายไปใช้
> ฐานข้อมูลจริง (Supabase Postgres / MongoDB Atlas free tier) — ดูหมายเหตุเพิ่มเติมใน SYSTEM_SPEC.md
> ข้อ 6

## เกี่ยวกับระบบ Login

โจทย์ระบุว่า "ไม่บังคับ" ให้มีระบบสมัครสมาชิก/เข้าสู่ระบบ และกำหนดให้มีผู้ใช้เพียง 1 คน (เจ้าของหอพัก)
โปรเจกต์นี้จึง**ไม่ทำระบบ login** เพื่อความง่ายและตรงตามขอบเขตที่กำหนด — ข้อมูลทั้งหมดอยู่ในเซิร์ฟเวอร์
ของคุณเอง ไม่มีผู้อื่นเข้าถึงได้นอกจากผ่าน URL ของเซิร์ฟเวอร์โดยตรง หน้า `settings.html` ทำหน้าที่เป็น
"ศูนย์ตั้งค่า" แทน ไม่ใช่หน้า login

## หมายเหตุเรื่องค่าปรับจ่ายช้า

ระบบให้เจ้าของหอพักกำหนดจำนวนวันผ่อนผันและอัตราค่าปรับเองได้ในหน้าตั้งค่า (ค่าเริ่มต้น 7 วัน / 100 บาทต่อวัน
ตามที่ระบุมา) เงื่อนไขนี้เป็นนโยบายทางธุรกิจที่ควรระบุไว้ในสัญญาเช่าที่เซ็นกับผู้เช่าให้ชัดเจนตั้งแต่ต้น
Claude ไม่ใช่นักกฎหมายและซอฟต์แวร์นี้ไม่ได้ตรวจสอบความถูกต้องตามกฎหมายของอัตราค่าปรับให้ — หากต้องการ
ความชัดเจนด้านกฎหมายสัญญาเช่า/ค่าปรับ ควรปรึกษาผู้เชี่ยวชาญหรืออ้างอิงประกาศคณะกรรมการว่าด้วยสัญญา
เรื่องให้ธุรกิจการให้เช่าที่พักอาศัยเป็นธุรกิจที่ควบคุมสัญญา
