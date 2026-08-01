// lib/contractAlerts.js
// รวมโค้ดที่เกี่ยวกับ "แจ้งเตือนสัญญาหอพักใกล้หมดอายุ" — ทั้งฝั่งคำนวณรายการ (ใช้แสดงบน dashboard)
// และฝั่งส่งเข้า Discord webhook ของหอพัก (คนละอันกับ webhook ฟีดแบ็คถึงผู้พัฒนาใน .env)

const { getDB } = require('../db');
const { thaiNow } = require('./thaiTime');

function daysBetween(a, b) {
  return Math.floor((new Date(b) - new Date(a)) / (24 * 60 * 60 * 1000));
}

// คืนรายชื่อผู้เช่าที่ยังเช่าอยู่และสัญญาใกล้หมด (หรือเลยกำหนดแล้วแต่ยังไม่ได้ย้ายออก)
// เรียงจากใกล้หมดอายุที่สุด/เลยกำหนดมากที่สุดขึ้นก่อน
async function getExpiringTenants(daysBefore) {
  const db = getDB();
  const today = thaiNow().dateStr; // ใช้วันที่ตามเวลาไทยจริง ไม่ใช่เวลาเครื่อง server
  const [tenants, rooms, floors] = await Promise.all([
    db.collection('tenants').find({ status: 'active' }, { projection: { _id: 0 } }).toArray(),
    db.collection('rooms').find({}, { projection: { _id: 0 } }).toArray(),
    db.collection('floors').find({}, { projection: { _id: 0 } }).toArray()
  ]);

  return tenants
    .map((t) => {
      const room = rooms.find((r) => r.id === t.roomId);
      const floor = room ? floors.find((f) => f.id === room.floorId) : null;
      return {
        tenantId: t.id,
        tenantName: t.name,
        roomNumber: room ? room.roomNumber : '-',
        floorName: floor ? floor.name : '',
        endDate: t.endDate,
        daysLeft: daysBetween(today, t.endDate)
      };
    })
    .filter((t) => t.daysLeft <= daysBefore)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

function buildAlertEmbed(expiring) {
  const lines = expiring.map((t) => {
    const room = `${t.floorName ? t.floorName + ' / ' : ''}ห้อง ${t.roomNumber}`;
    const when = t.daysLeft < 0
      ? `⛔ เกินกำหนดแล้ว ${Math.abs(t.daysLeft)} วัน`
      : t.daysLeft === 0
        ? '🔴 หมดอายุวันนี้'
        : `🟡 เหลืออีก ${t.daysLeft} วัน`;
    return `**${room}** — ${t.tenantName} (หมดสัญญา ${t.endDate}) — ${when}`;
  });
  return {
    title: '📋 แจ้งเตือนสัญญาหอพักใกล้หมดอายุ',
    description: lines.join('\n').slice(0, 3900),
    color: 0xf5a524,
    timestamp: new Date().toISOString()
  };
}

// ส่งแจ้งเตือนจริงเข้า Discord (ใช้ทั้งตอนส่งอัตโนมัติตามเวลา และตอนกดทดสอบเอง)
async function sendContractAlert() {
  const db = getDB();
  const settings = await db.collection('settings').findOne({ key: 'main' });
  if (!settings || !settings.contractAlertWebhookUrl) return { sent: false, reason: 'no-webhook' };

  const daysBefore = Number(settings.contractAlertDaysBefore || 15);
  const expiring = await getExpiringTenants(daysBefore);
  if (!expiring.length) return { sent: false, reason: 'none-expiring' };

  const embed = buildAlertEmbed(expiring);
  const discordRes = await fetch(settings.contractAlertWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ embeds: [embed] })
  });
  if (!discordRes.ok) {
    const detail = await discordRes.text().catch(() => '');
    console.error('ส่งแจ้งเตือนสัญญาไป Discord ไม่สำเร็จ:', discordRes.status, detail);
    return { sent: false, reason: 'discord-error', status: discordRes.status };
  }
  return { sent: true, count: expiring.length };
}

// ส่งข้อความทดสอบสั้น ๆ เพื่อเช็คว่า webhook URL ที่กรอกไว้ใช้งานได้จริง
async function sendTestPing(webhookUrl) {
  const embed = {
    title: '✅ ทดสอบการเชื่อมต่อ Discord webhook',
    description: 'ถ้าเห็นข้อความนี้ แปลว่าตั้งค่า webhook สำหรับแจ้งเตือนสัญญาหอพักเรียบร้อยแล้ว',
    color: 0x3ba55d,
    timestamp: new Date().toISOString()
  };
  const discordRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ embeds: [embed] })
  });
  if (!discordRes.ok) {
    const detail = await discordRes.text().catch(() => '');
    throw new Error(`Discord ตอบกลับผิดพลาด (${discordRes.status}) ${detail.slice(0, 200)}`);
  }
}

// เรียกทุกนาทีจาก server.js — เช็คว่าถึงเวลาที่ตั้งไว้ (ตามเวลาไทยจริง) หรือยัง แล้วกันส่งซ้ำในวันเดียวกัน
async function checkAndSendScheduled() {
  try {
    const db = getDB();
    const settings = await db.collection('settings').findOne({ key: 'main' });
    if (!settings || !settings.contractAlertEnabled || !settings.contractAlertWebhookUrl) return;

    const { dateStr, timeStr } = thaiNow();
    if (settings.contractAlertLastSentDate === dateStr) return; // ส่งไปแล้ววันนี้ (เวลาไทย)
    if (timeStr < (settings.contractAlertTime || '09:00')) return; // ยังไม่ถึงเวลาที่ตั้งไว้

    // บันทึกว่าส่งของวันนี้ไปแล้วก่อนเริ่มยิง webhook กันกรณี interval ทำงานถี่ทำให้ส่งซ้ำ
    await db.collection('settings').updateOne({ key: 'main' }, { $set: { contractAlertLastSentDate: dateStr } });
    await sendContractAlert();
  } catch (err) {
    console.error('ตรวจสอบ/ส่งแจ้งเตือนสัญญาอัตโนมัติผิดพลาด:', err.message);
  }
}

module.exports = { getExpiringTenants, sendContractAlert, sendTestPing, checkAndSendScheduled };
