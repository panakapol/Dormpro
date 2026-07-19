# SYSTEM_SPEC.md — ระบบจัดการหอพัก

## 1. ภาพรวม
ระบบสำหรับเจ้าของหอพัก (ผู้ใช้คนเดียว ไม่มีระบบสมาชิก/ล็อกอิน เพราะโจทย์ไม่บังคับและกำหนดให้มี
ผู้ใช้เพียง 1 คน) ใช้จัดการชั้น/ห้องพัก ผู้เช่า สัญญาเช่ารายเดือน (6/12 เดือน) และบิลค่าเช่ารายเดือน
พร้อมคำนวณค่าปรับจ่ายช้าอัตโนมัติ และพิมพ์ใบเสร็จ

**Stack:** HTML/CSS/JS (Bootstrap-free, custom design system) + Node.js/Express + MongoDB Atlas (free tier)

## 2. Data Schema (เก็บใน data/db.json)

### settings
```json
{
  "dormName": "string",
  "address": "string",
  "waterRate": "number (บาท/หน่วย)",
  "electricRate": "number (บาท/หน่วย)",
  "lateFeePerDay": "number (บาท/วัน)",
  "graceDays": "number (จำนวนวันที่จ่ายช้าได้ก่อนโดนปรับ)",
  "onboarded": "boolean"
}
```

### floors
```json
{ "id": "string", "name": "string" }
```

### rooms
```json
{
  "id": "string",
  "floorId": "string (ref floors.id)",
  "roomNumber": "string",
  "rent": "number",
  "status": "'vacant' | 'occupied'"
}
```

### tenants
```json
{
  "id": "string",
  "roomId": "string (ref rooms.id)",
  "name": "string",
  "phone": "string",
  "note": "string",
  "contractMonths": "6 | 12",
  "startDate": "YYYY-MM-DD",
  "endDate": "YYYY-MM-DD (คำนวณอัตโนมัติ)",
  "rentAtSigning": "number (ล็อกค่าเช่า ณ วันทำสัญญา)",
  "status": "'active' | 'moved_out'"
}
```

### payments (บิลรายเดือน)
```json
{
  "id": "string",
  "tenantId": "string (ref tenants.id)",
  "month": "YYYY-MM",
  "rent": "number",
  "waterUnits": "number", "water": "number",
  "electricUnits": "number", "electric": "number",
  "other": "number",
  "total": "number (ไม่รวมค่าปรับ)",
  "dueDate": "YYYY-MM-DD",
  "paidDate": "YYYY-MM-DD | null"
}
```
status / lateDays / lateFee / grandTotal **ไม่ได้เก็บลงไฟล์** แต่คำนวณสดทุกครั้งที่เรียก API
(เทียบวันที่ปัจจุบันกับ dueDate + graceDays) เพื่อให้ค่าปรับอัปเดตอัตโนมัติทุกวันโดยไม่ต้องมี cron job

## 3. API Endpoints

| Method | Path | คำอธิบาย |
|---|---|---|
| GET | /api/health | เช็คสถานะเซิร์ฟเวอร์ |
| GET/PUT | /api/settings | ดู/แก้ไขค่าตั้งค่าหอพัก |
| GET/POST | /api/floors | ดู/เพิ่มชั้น |
| DELETE | /api/floors/:id | ลบชั้น (ต้องไม่มีห้องเหลือ) |
| GET/POST | /api/rooms | ดู/เพิ่มห้อง (query: floorId, status, q) |
| GET/PUT/DELETE | /api/rooms/:id | ดู/แก้ไข/ลบห้อง |
| GET/POST | /api/tenants | ดู/เพิ่มผู้เช่า (query: status, roomId, q) |
| GET/PUT/DELETE | /api/tenants/:id | ดู/แก้ไข/ลบผู้เช่า |
| POST | /api/tenants/:id/move-out | บันทึกย้ายออก (ปลดล็อกห้องเป็นว่าง) |
| GET/POST | /api/payments | ดู/สร้างบิล (query: tenantId, status, month) |
| GET/PUT/DELETE | /api/payments/:id | ดู/แก้ไข/ลบบิล |
| PUT | /api/payments/:id/pay | บันทึกว่าชำระแล้ว |
| GET | /api/receipt/:paymentId | ข้อมูลรวมสำหรับพิมพ์ใบเสร็จ |
| GET | /api/dashboard/summary | สรุปภาพรวม (จำนวนห้อง/อัตราเข้าพัก/ค้างชำระ/รายรับ) |
| GET | /api/trash | รายการที่ถูกลบ (กู้คืนได้ภายใน 7 วัน) |
| POST | /api/trash/:id/restore | กู้คืนรายการจากถังขยะ |
| DELETE | /api/trash/:id | ลบทิ้งถาวรทันที (ไม่รอครบ 7 วัน) |
| POST | /api/system/reset | รีเซ็ตข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้น (ล้างชั้น/ห้อง/ผู้เช่า/บิล/ถังขยะ) |

## 4. ฟังก์ชันเฉพาะของระบบ (ตามขอบเขตข้อ 1.6)
**การคำนวณค่าปรับจ่ายช้าอัตโนมัติ:** ถ้าวันนี้เกิน dueDate + graceDays (ตั้งค่าได้ ค่าเริ่มต้น 7 วัน)
ระบบคำนวณค่าปรับ = จำนวนวันที่เกิน × lateFeePerDay (ตั้งค่าได้ ค่าเริ่มต้น 100 บาท/วัน) โดยอัตโนมัติ
ทุกครั้งที่เปิดดูข้อมูล ไม่ต้องกดคำนวณเอง

## 4.1 ถังขยะ (Soft Delete) และการรีเซ็ตระบบ
เมื่อลบชั้น/ห้อง/ผู้เช่า/บิล ระบบจะ**ไม่ลบถาวรทันที** แต่ย้ายข้อมูลไปเก็บไว้ที่ collection `trash`
พร้อม timestamp วันที่ลบ ผู้ใช้กู้คืนได้จากหน้า "ตั้งค่า" ภายใน 7 วัน หลังจากนั้นระบบจะลบถาวรอัตโนมัติ
(ตรวจสอบและล้างรายการที่หมดอายุทุกครั้งที่มีการเรียก `/api/trash`) หน้า "ตั้งค่า" ยังมีปุ่ม "รีเซ็ตระบบ
ทั้งหมด" (ยืนยัน 2 ขั้นตอน) สำหรับล้างข้อมูลทั้งหมดกลับไปตั้งค่าใหม่ตั้งแต่ต้น

## 5. หน้าจอ (public/)
- `index.html` — หน้าต้อนรับ + คำแนะนำการใช้งานคร่าว ๆ
- `dashboard.html` — ภาพรวม: จำนวนห้อง/อัตราเข้าพัก/ค้างชำระ/รายรับ + สรุปตามชั้น
- `rooms.html` — จัดการชั้นและห้องพัก (เพิ่ม/แก้ไข/ลบ, กรองตามชั้น/สถานะ, ค้นหาเลขห้อง)
- `tenants.html` — จัดการผู้เช่า (เพิ่ม/แก้ไข/ย้ายออก, กรองสถานะ, ค้นหาชื่อ/เบอร์)
- `payments.html` — ออกบิล/รับชำระ/พิมพ์ใบเสร็จ (กรองสถานะ/ผู้เช่า/เดือน)
- `settings.html` — ตั้งค่าชื่อหอพัก ที่อยู่ อัตราค่าน้ำ-ไฟ เงื่อนไขค่าปรับ
- `receipt.html` — ใบเสร็จพิมพ์ได้ (window.print)

## 6. หมายเหตุเรื่อง Deploy บน Render
- โปรเจกต์นี้เก็บข้อมูลบน **MongoDB Atlas** (ผ่าน environment variable `DATABASE_URL`) ไม่ใช่ไฟล์ในเครื่อง
  หรือ disk ของ Render อีกต่อไป ดังนั้นข้อมูล**ไม่หาย**แม้ Render จะ redeploy/restart/idle หรือปิดคอมพิวเตอร์
  ของผู้ใช้เอง เพราะ Atlas เป็นเซิร์ฟเวอร์ฐานข้อมูลแยกต่างหากที่รันอยู่ตลอดเวลา
- ต้องตั้งค่า `DATABASE_URL` ทั้งในไฟล์ `.env` (ตอนรัน local) และใน Render → Environment Variables
  (ตอน deploy) ด้วย connection string เดียวกัน — ดูขั้นตอนละเอียดใน README.md
