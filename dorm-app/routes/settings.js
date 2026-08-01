const express = require('express');
const router = express.Router();
const { getDB } = require('../db');
const { sendTestPing, sendContractAlert } = require('../lib/contractAlerts');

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
  const allowed = [
    'dormName', 'address', 'waterRate', 'electricRate', 'lateFeePerDay', 'graceDays', 'onboarded',
    'contractAlertWebhookUrl', 'contractAlertEnabled', 'contractAlertDaysBefore', 'contractAlertTime'
  ];
  const updates = {};
  allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
  await getDB().collection('settings').updateOne({ key: 'main' }, { $set: updates });
  const settings = await getDB().collection('settings').findOne({ key: 'main' });
  res.json(stripKey(settings));
});

// POST /api/settings/test-webhook - ส่งข้อความทดสอบไป Discord webhook ที่กรอกไว้ (เช็คว่า URL ใช้งานได้จริง)
router.post('/test-webhook', async (req, res) => {
  const webhookUrl = (req.body.webhookUrl || '').toString().trim();
  if (!webhookUrl) return res.status(400).json({ error: 'กรุณากรอก Discord webhook URL ก่อนทดสอบ' });
  try {
    await sendTestPing(webhookUrl);
    res.json({ success: true });
  } catch (err) {
    res.status(502).json({ error: 'ส่งข้อความทดสอบไม่สำเร็จ: ' + err.message });
  }
});

// POST /api/settings/send-contract-alert-now - สั่งส่งแจ้งเตือนสัญญาใกล้หมดอายุทันที (ไม่ต้องรอถึงเวลาที่ตั้งไว้)
router.post('/send-contract-alert-now', async (req, res) => {
  try {
    const result = await sendContractAlert();
    if (!result.sent) {
      const reasonMsg = {
        'no-webhook': 'ยังไม่ได้ตั้งค่า Discord webhook URL',
        'none-expiring': 'ตอนนี้ไม่มีสัญญาห้องไหนใกล้หมดอายุ จึงไม่มีอะไรต้องแจ้งเตือน',
        'discord-error': 'ส่งไป Discord ไม่สำเร็จ ตรวจสอบ webhook URL อีกครั้ง'
      };
      return res.json({ sent: false, message: reasonMsg[result.reason] || 'ไม่ได้ส่งแจ้งเตือน' });
    }
    res.json({ sent: true, count: result.count });
  } catch (err) {
    res.status(502).json({ error: 'ส่งแจ้งเตือนไม่สำเร็จ: ' + err.message });
  }
});

module.exports = router;
