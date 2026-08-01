const express = require('express');
const router = express.Router();
const { getDB, moveToTrash, DEFAULT_SETTINGS } = require('../db');

const noId = { projection: { _id: 0 } };

// POST /api/system/reset - ลบข้อมูลทั้งหมด แต่เก็บสำเนาไว้ในถังขยะก่อน (กู้คืนได้ภายใน 7 วัน)
router.post('/reset', async (req, res) => {
  const db = getDB();

  const [floors, rooms, tenants, payments, expenses, settings] = await Promise.all([
    db.collection('floors').find({}, noId).toArray(),
    db.collection('rooms').find({}, noId).toArray(),
    db.collection('tenants').find({}, noId).toArray(),
    db.collection('payments').find({}, noId).toArray(),
    db.collection('expenses').find({}, noId).toArray(),
    db.collection('settings').findOne({ key: 'main' }, noId)
  ]);

  const hasAnyData = floors.length || rooms.length || tenants.length || payments.length || expenses.length;
  if (hasAnyData) {
    // เก็บสำเนาข้อมูลทั้งหมดไว้ในถังขยะเป็นรายการเดียว กู้คืนได้ภายใน 7 วันเหมือนรายการอื่น ๆ
    await moveToTrash('full_backup', 'ข้อมูลทั้งหมดก่อนล้างระบบ', { floors, rooms, tenants, payments, expenses, settings });
  }

  await db.collection('settings').updateOne({ key: 'main' }, { $set: DEFAULT_SETTINGS }, { upsert: true });
  await db.collection('floors').deleteMany({});
  await db.collection('rooms').deleteMany({});
  await db.collection('tenants').deleteMany({});
  await db.collection('payments').deleteMany({});
  await db.collection('expenses').deleteMany({});
  // หมายเหตุ: ไม่ล้างถังขยะ เพื่อให้ยังกู้คืนสำเนาที่เพิ่งสร้าง (และรายการอื่นที่ยังไม่หมดอายุ) ได้

  res.json({ success: true });
});

module.exports = router;
