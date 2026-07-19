const express = require('express');
const router = express.Router();
const { getDB } = require('../db');

function stripKey(doc) {
  if (!doc) return doc;
  const { _id, key, ...rest } = doc;
  return rest;
}

// GET /api/settings - ดึงค่าตั้งค่าหอพัก
router.get('/', async (req, res) => {
  const settings = await getDB().collection('settings').findOne({ key: 'main' });
  res.json(stripKey(settings));
});

// PUT /api/settings - แก้ไขค่าตั้งค่าหอพัก
router.put('/', async (req, res) => {
  const allowed = ['dormName', 'address', 'waterRate', 'electricRate', 'lateFeePerDay', 'graceDays', 'onboarded'];
  const updates = {};
  allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
  await getDB().collection('settings').updateOne({ key: 'main' }, { $set: updates });
  const settings = await getDB().collection('settings').findOne({ key: 'main' });
  res.json(stripKey(settings));
});

module.exports = router;
