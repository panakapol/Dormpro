# DormPro v4 — สรุปการเปลี่ยนแปลง (ตอบฟีดแบ็คจาก Discord)

## 1. แจ้งเตือนสัญญาใกล้หมดอายุ (ใหม่ทั้งหมด)
- `db.js` — เพิ่ม settings: `contractAlertWebhookUrl`, `contractAlertEnabled`, `contractAlertDaysBefore`, `contractAlertTime`, `contractAlertLastSentDate`
- `lib/thaiTime.js` — อ่านวัน/เวลาปัจจุบันตามโซนเวลา **Asia/Bangkok เสมอ** ไม่ว่าเซิร์ฟเวอร์ (เช่น Render) จะตั้งเวลาเครื่องเป็นโซนไหนก็ตาม แก้ปัญหาเวลาไม่ตรง
- `lib/contractAlerts.js` — คำนวณรายชื่อห้อง/ผู้เช่าที่สัญญาใกล้หมด (หรือเลยกำหนดแล้ว) และส่งเข้า Discord webhook ของหอพักเป็น embed สรุปทุกห้องในข้อความเดียว
- `server.js` — ตั้ง `setInterval` เช็คทุก 1 นาทีว่าถึง "เวลาที่ตั้งไว้" (เวลาไทยจริง) หรือยัง แล้วส่งแจ้งเตือน 1 ครั้ง/วัน (กันส่งซ้ำด้วย `contractAlertLastSentDate`)
- `routes/dashboard.js` — `/api/dashboard/summary` คืนค่า `expiringContracts` (ลิสต์) และ `expiringCount` เพิ่มเติม
- `routes/settings.js` — endpoint ใหม่ `POST /api/settings/test-webhook` (ทดสอบ URL) และ `POST /api/settings/send-contract-alert-now` (สั่งส่งทันที)
- **หน้า "ห้องทั้งหมด"** — การ์ดสรุป "⏰ สัญญาใกล้หมดอายุ" ด้านบนสุด คลิกแล้วไปหน้าผู้เช่าได้เลย
- **แถบเมนูซ้าย** — badge ตัวเลข "สัญญาใกล้หมด" ในกล่องสรุปห้อง
- **หน้าตั้งค่า** — การ์ดใหม่ "🔔 แจ้งเตือนสัญญาใกล้หมดอายุ (Discord)" ให้กรอก webhook URL, จำนวนวันแจ้งล่วงหน้า, เวลาที่จะส่งทุกวัน (เวลาไทย) พร้อมปุ่มทดสอบและปุ่มส่งทันที

> หมายเหตุ: webhook นี้แยกจาก `DISCORD_WEBHOOK_URL` ใน `.env` (ที่ใช้ส่งฟีดแบ็คถึงผู้พัฒนา) — อันนี้เป็น webhook ของหอพักแต่ละที่เอง กรอกผ่านหน้าตั้งค่าได้เลย ไม่ต้องแก้โค้ด

## 2. ออกบิลทั้งหมดของเดือนนี้ในคลิกเดียว
- `routes/payments.js` — endpoint ใหม่ `POST /api/payments/bulk-generate { month, dueDate }` สร้างบิลค่าเช่าให้ผู้เช่าที่กำลังเช่าอยู่ **ทุกคนที่ยังไม่มีบิลของเดือนนั้น** (ข้ามคนที่มีบิลอยู่แล้วอัตโนมัติ ไม่สร้างซ้ำ)
- ค่าน้ำ-ไฟตั้งต้นที่ 0 หน่วย มาใส่เลขมิเตอร์ทีหลังทีละห้องได้ (ดูข้อ 4)
- หน้า "บิล/ชำระเงิน" — ปุ่มใหม่ "📇 ออกบิลทั้งหมดของเดือนนี้" เปิด modal ให้เลือกงวดเดือน/วันครบกำหนด แล้วสร้างให้ทีเดียว พร้อมสรุปว่าสร้างกี่ห้อง/ข้ามกี่ห้อง

## 3. หน่วยน้ำ-ไฟ จดจากเลขมิเตอร์ ไม่ใช่กรอกหน่วยตรง ๆ
- `routes/payments.js` — payment แต่ละใบเก็บ `prevWaterMeter/currWaterMeter` และ `prevElectricMeter/currElectricMeter` แทน `waterUnits/electricUnits` ตรง ๆ (หน่วยที่ใช้คำนวณจาก curr - prev ฝั่ง backend เสมอ ป้องกันกรอกผิด/แก้ยอดมั่ว)
- validate ว่าเลขมิเตอร์เดือนนี้ต้องไม่น้อยกว่าเดือนก่อน
- endpoint ใหม่ `GET /api/payments/last-meter/:tenantId` —ดึงเลขมิเตอร์ล่าสุดของผู้เช่ามา prefill ช่อง "เดือนก่อน" อัตโนมัติตอนออกบิลใหม่
- หน้า "บิล/ชำระเงิน" — modal ออกบิลเปลี่ยนเป็นกรอกเลขมิเตอร์ 2 ช่อง (เดือนก่อน/เดือนนี้) ต่อประเภท พร้อมโชว์ "ใช้ไปกี่หน่วย" แบบเรียลไทม์
- เพิ่มปุ่ม "แก้ไข" ต่อบิลที่ยังไม่จ่าย ให้กลับมาใส่/แก้เลขมิเตอร์ทีหลังได้ (ใช้คู่กับข้อ 2 ตอนออกบิลรวมทั้งหอ)

## 4. คืนเงินมัดจำตอนย้ายออก
- `routes/tenants.js` — `POST /api/tenants/:id/move-out` รับ `deductionAmount`, `deductionNote`, `refundAmount` เพิ่มเติม บันทึกไว้ที่ผู้เช่า (`depositDeduction`, `depositDeductionNote`, `depositRefund`)
- ถ้ามีการคืนเงิน จะสร้างรายการใน `expenses` (หมวด "อื่น ๆ") อัตโนมัติ ให้ไปโผล่ในหน้า "สรุปยอดรายเดือน" ทันที
- `public/js/common.js` — popup ใหม่ `checkoutDialog()` ใช้ร่วมกันทั้งหน้า "ห้องทั้งหมด" และหน้า "ผู้เช่า": โชว์ยอดมัดจำ ให้กรอกยอดหักค่าเสียหาย + สาเหตุ แล้วคำนวณยอดคืนให้อัตโนมัติ (แก้ไขเองได้)

## ไฟล์ที่แก้/เพิ่มทั้งหมด
```
db.js                              (settings ใหม่)
server.js                          (สตาร์ท scheduler)
lib/thaiTime.js                    (ใหม่)
lib/contractAlerts.js              (ใหม่)
routes/dashboard.js                (expiringContracts)
routes/settings.js                 (test-webhook, send-contract-alert-now)
routes/tenants.js                  (move-out คืนมัดจำ)
routes/payments.js                 (มิเตอร์, last-meter, bulk-generate)
public/css/styles.css              (.mb-16)
public/dashboard.html              (#expiring-widget)
public/payments.html               (modal มิเตอร์ + ปุ่ม/modal ออกบิลรวม)
public/settings.html               (การ์ดตั้งค่า Discord)
public/js/common.js                (checkoutDialog)
public/js/nav.js                   (badge สัญญาใกล้หมด)
public/js/dashboard.js             (widget + checkout ใหม่)
public/js/tenants.js               (checkout ใหม่)
public/js/payments.js              (มิเตอร์ + แก้ไขบิล + ออกบิลรวม)
```
