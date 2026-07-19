const express = require('express');
const router = express.Router();
const { getDB, DEFAULT_SETTINGS } = require('../db');

// POST /api/system/reset - รีเซ็ตข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้น
router.post('/reset', async (req, res) => {
  const db = getDB();
  await db.collection('settings').updateOne({ key: 'main' }, { $set: DEFAULT_SETTINGS }, { upsert: true });
  await db.collection('floors').deleteMany({});
  await db.collection('rooms').deleteMany({});
  await db.collection('tenants').deleteMany({});
  await db.collection('payments').deleteMany({});
  await db.collection('trash').deleteMany({});
  res.json({ success: true });
});

module.exports = router;
