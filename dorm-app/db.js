// db.js
// เก็บข้อมูลถาวรด้วย MongoDB Atlas (free tier) แทนไฟล์ JSON ในเครื่อง
// เพราะ Render free tier มี disk แบบ ephemeral (ข้อมูลหายเมื่อ redeploy/restart/idle)
// ต้องตั้งค่า environment variable ชื่อ DATABASE_URL เป็น connection string ของ MongoDB Atlas
// ดูวิธีตั้งค่าใน README.md หัวข้อ "ตั้งค่าฐานข้อมูล MongoDB Atlas"

require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.DATABASE_URL;
if (!uri) {
  console.error('❌ ไม่พบ DATABASE_URL — กรุณาตั้งค่าในไฟล์ .env (ดูวิธีทำใน README.md)');
  process.exit(1);
}

const client = new MongoClient(uri);
let dbInstance = null;

const DEFAULT_SETTINGS = {
  key: 'main',
  dormName: 'หอพักของฉัน',
  address: 'กรุงเทพมหานคร',
  waterRate: 18,
  electricRate: 8,
  lateFeePerDay: 100,
  graceDays: 7,
  onboarded: false,
  // แจ้งเตือนสัญญาใกล้หมดอายุเข้า Discord ของหอ (คนละอันกับ DISCORD_WEBHOOK_URL ที่ใช้ส่งฟีดแบ็คถึงผู้พัฒนา)
  contractAlertWebhookUrl: '',
  contractAlertEnabled: false,
  contractAlertDaysBefore: 15,
  contractAlertTime: '09:00', // เวลาไทย (Asia/Bangkok) HH:mm ที่จะส่งแจ้งเตือนทุกวัน
  contractAlertLastSentDate: null // วันที่ (ตามเวลาไทย) ที่ส่งแจ้งเตือนล่าสุด กันส่งซ้ำในวันเดียวกัน
};

// เรียกครั้งเดียวตอนเซิร์ฟเวอร์เริ่มทำงาน (ดู server.js)
async function connectDB() {
  if (dbInstance) return dbInstance;
  await client.connect();
  dbInstance = client.db('dorm_manager');

  const settingsCol = dbInstance.collection('settings');
  const existing = await settingsCol.findOne({ key: 'main' });
  if (!existing) {
    await settingsCol.insertOne(DEFAULT_SETTINGS);
  }
  console.log('✅ เชื่อมต่อ MongoDB Atlas สำเร็จ');
  return dbInstance;
}

function getDB() {
  if (!dbInstance) throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูล (เรียก connectDB ก่อน)');
  return dbInstance;
}

function genId() {
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

const TRASH_RETENTION_DAYS = 7;

// ลบรายการในถังขยะที่เกิน 7 วันออกอย่างถาวร — เรียกทุกครั้งที่มีการแตะถังขยะ
async function purgeExpiredTrash() {
  const db = getDB();
  const cutoff = new Date(Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db.collection('trash').deleteMany({ deletedAt: { $lt: cutoff } });
}

async function moveToTrash(type, label, data) {
  const db = getDB();
  await db.collection('trash').insertOne({
    id: genId(),
    type,
    label,
    data,
    deletedAt: new Date().toISOString()
  });
}

module.exports = { connectDB, getDB, genId, moveToTrash, purgeExpiredTrash, TRASH_RETENTION_DAYS, DEFAULT_SETTINGS };
