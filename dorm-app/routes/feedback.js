const express = require('express');
const router = express.Router();

// POST /api/feedback - ส่งฟีดแบ็คจากผู้ใช้ไปยัง Discord ของผู้พัฒนา
// หมายเหตุ: Webhook URL เก็บไว้ที่ฝั่งเซิร์ฟเวอร์เท่านั้น (.env) ไม่ฝังไว้ในโค้ดฝั่งเว็บ
// เพราะถ้าฝังไว้ในไฟล์ .js ของหน้าเว็บ ใครก็เปิดดู source แล้วคัดลอก URL ไปสแปมข้อความเข้า Discord ของเราได้
router.post('/', async (req, res) => {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(500).json({ error: 'ยังไม่ได้ตั้งค่า DISCORD_WEBHOOK_URL บนเซิร์ฟเวอร์' });
  }

  const name = (req.body.name || '').toString().trim().slice(0, 80);
  const message = (req.body.message || '').toString().trim().slice(0, 1500);

  if (!message) {
    return res.status(400).json({ error: 'กรุณาระบุปัญหาที่พบ' });
  }

  const embed = {
    title: '📩 ฟีดแบ็คใหม่จาก DormPro',
    color: 0x7c5cff,
    fields: [
      { name: 'ผู้แจ้ง', value: name || 'ไม่ระบุชื่อ' },
      { name: 'ปัญหาที่พบ', value: message }
    ],
    timestamp: new Date().toISOString()
  };

  try {
    const discordRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] })
    });
    if (!discordRes.ok) {
      const detail = await discordRes.text().catch(() => '');
      console.error('ส่งฟีดแบ็คไป Discord ไม่สำเร็จ:', discordRes.status, detail);
      return res.status(502).json({ error: 'ส่งฟีดแบ็คไม่สำเร็จ กรุณาลองใหม่ภายหลัง' });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('ส่งฟีดแบ็คไป Discord ผิดพลาด:', err.message);
    res.status(502).json({ error: 'ส่งฟีดแบ็คไม่สำเร็จ กรุณาลองใหม่ภายหลัง' });
  }
});

module.exports = router;
