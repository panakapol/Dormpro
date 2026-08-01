const express = require('express');
const router = express.Router();
const { getDB, genId, moveToTrash } = require('../db');

const noId = { projection: { _id: 0 } };

function daysBetween(a, b) {
  const MS = 24 * 60 * 60 * 1000;
  return Math.floor((new Date(b) - new Date(a)) / MS);
}

function computeStatus(payment, settings) {
  const today = new Date().toISOString().slice(0, 10);
  if (payment.paidDate) {
    const lateDays = Math.max(0, daysBetween(payment.dueDate, payment.paidDate) - settings.graceDays);
    const lateFee = lateDays > 0 ? lateDays * settings.lateFeePerDay : 0;
    return { status: 'paid', lateDays, lateFee };
  }
  const lateDaysRaw = daysBetween(payment.dueDate, today);
  if (lateDaysRaw <= settings.graceDays) return { status: 'unpaid', lateDays: 0, lateFee: 0 };
  const lateDays = lateDaysRaw - settings.graceDays;
  return { status: 'overdue', lateDays, lateFee: lateDays * settings.lateFeePerDay };
}

async function enrich(payment) {
  const settings = await getDB().collection('settings').findOne({ key: 'main' });
  const { status, lateDays, lateFee } = computeStatus(payment, settings);
  const grandTotal = payment.total + lateFee;
  return { ...payment, status, lateDays, lateFee, grandTotal };
}

router.get('/', async (req, res) => {
  const db = getDB();
  const { tenantId, status, month } = req.query;
  const filter = {};
  if (tenantId) filter.tenantId = tenantId;
  if (month) filter.month = month;
  let payments = await db.collection('payments').find(filter, noId).toArray();
  payments = await Promise.all(payments.map(enrich));
  if (status) payments = payments.filter((p) => p.status === status);
  res.json(payments);
});

// GET /api/payments/last-meter/:tenantId - เลขมิเตอร์น้ำ/ไฟล่าสุดของผู้เช่ารายนี้ ใช้ prefill "เลขมิเตอร์เดือนก่อน" ตอนออกบิลใหม่
router.get('/last-meter/:tenantId', async (req, res) => {
  const db = getDB();
  const last = await db.collection('payments')
    .find({ tenantId: req.params.tenantId }, noId)
    .sort({ createdAt: -1 })
    .limit(1)
    .toArray();
  if (!last.length) return res.json({ prevWaterMeter: 0, prevElectricMeter: 0 });
  res.json({
    prevWaterMeter: last[0].currWaterMeter || 0,
    prevElectricMeter: last[0].currElectricMeter || 0
  });
});

// POST /api/payments/bulk-generate - ออกบิลค่าเช่าให้ผู้เช่าที่กำลังเช่าอยู่ทุกคนในคลิกเดียว
// (ค่าน้ำ-ไฟตั้งต้นที่ 0 หน่วย ให้มาใส่เลขมิเตอร์ทีหลังทีละห้องผ่านการแก้ไขบิลได้)
router.post('/bulk-generate', async (req, res) => {
  const db = getDB();
  const { month, dueDate } = req.body;
  if (!month || !dueDate) return res.status(400).json({ error: 'กรุณาระบุ month และ dueDate' });

  const activeTenants = await db.collection('tenants').find({ status: 'active' }, noId).toArray();
  const existing = await db.collection('payments').find({ month }, noId).toArray();
  const existingTenantIds = new Set(existing.map((p) => p.tenantId));
  const toCreate = activeTenants.filter((t) => !existingTenantIds.has(t.id));

  const created = [];
  for (const tenant of toCreate) {
    const lastPayment = await db.collection('payments')
      .find({ tenantId: tenant.id }, noId)
      .sort({ createdAt: -1 })
      .limit(1)
      .toArray();
    const prevWaterMeter = lastPayment.length ? (lastPayment[0].currWaterMeter || 0) : 0;
    const prevElectricMeter = lastPayment.length ? (lastPayment[0].currElectricMeter || 0) : 0;
    const rent = tenant.rentAtSigning;
    const payment = {
      id: genId(), tenantId: tenant.id, month, rent,
      prevWaterMeter, currWaterMeter: prevWaterMeter, prevElectricMeter, currElectricMeter: prevElectricMeter,
      waterUnits: 0, electricUnits: 0, water: 0, electric: 0, other: 0, total: rent,
      dueDate, paidDate: null, createdAt: new Date().toISOString()
    };
    await db.collection('payments').insertOne(payment);
    const { _id, ...clean } = payment;
    created.push(clean);
  }

  res.json({
    createdCount: created.length,
    skippedCount: activeTenants.length - toCreate.length,
    payments: await Promise.all(created.map(enrich))
  });
});

router.get('/:id', async (req, res) => {
  const payment = await getDB().collection('payments').findOne({ id: req.params.id }, noId);
  if (!payment) return res.status(404).json({ error: 'ไม่พบรายการนี้' });
  res.json(await enrich(payment));
});

router.post('/', async (req, res) => {
  const db = getDB();
  const { tenantId, month, other, dueDate } = req.body;
  const prevWaterMeter = Number(req.body.prevWaterMeter || 0);
  const currWaterMeter = Number(req.body.currWaterMeter || 0);
  const prevElectricMeter = Number(req.body.prevElectricMeter || 0);
  const currElectricMeter = Number(req.body.currElectricMeter || 0);

  if (!tenantId || !month || !dueDate) {
    return res.status(400).json({ error: 'กรุณาระบุ tenantId, month และ dueDate' });
  }
  if (currWaterMeter < prevWaterMeter || currElectricMeter < prevElectricMeter) {
    return res.status(400).json({ error: 'เลขมิเตอร์เดือนนี้ต้องไม่น้อยกว่าเลขมิเตอร์เดือนก่อน' });
  }
  const tenant = await db.collection('tenants').findOne({ id: tenantId });
  if (!tenant) return res.status(404).json({ error: 'ไม่พบผู้เช่ารายนี้' });
  const settings = await db.collection('settings').findOne({ key: 'main' });

  const rent = tenant.rentAtSigning;
  const waterUnits = currWaterMeter - prevWaterMeter;
  const electricUnits = currElectricMeter - prevElectricMeter;
  const water = waterUnits * settings.waterRate;
  const electric = electricUnits * settings.electricRate;
  const otherAmt = Number(other || 0);
  const total = rent + water + electric + otherAmt;

  const payment = {
    id: genId(), tenantId, month, rent,
    prevWaterMeter, currWaterMeter, prevElectricMeter, currElectricMeter,
    waterUnits, electricUnits,
    water, electric, other: otherAmt, total, dueDate, paidDate: null,
    createdAt: new Date().toISOString()
  };
  await db.collection('payments').insertOne(payment);
  const { _id, ...cleanPayment } = payment;
  res.status(201).json(await enrich(cleanPayment));
});

router.put('/:id/pay', async (req, res) => {
  const db = getDB();
  const existing = await db.collection('payments').findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'ไม่พบรายการนี้' });
  const paidDate = req.body.paidDate || new Date().toISOString().slice(0, 10);
  await db.collection('payments').updateOne({ id: req.params.id }, { $set: { paidDate } });
  const payment = await db.collection('payments').findOne({ id: req.params.id }, noId);
  res.json(await enrich(payment));
});

router.put('/:id', async (req, res) => {
  const db = getDB();
  const current = await db.collection('payments').findOne({ id: req.params.id });
  if (!current) return res.status(404).json({ error: 'ไม่พบรายการนี้' });
  const settings = await db.collection('settings').findOne({ key: 'main' });

  const prevWaterMeter = req.body.prevWaterMeter !== undefined ? Number(req.body.prevWaterMeter) : (current.prevWaterMeter || 0);
  const currWaterMeter = req.body.currWaterMeter !== undefined ? Number(req.body.currWaterMeter) : (current.currWaterMeter || 0);
  const prevElectricMeter = req.body.prevElectricMeter !== undefined ? Number(req.body.prevElectricMeter) : (current.prevElectricMeter || 0);
  const currElectricMeter = req.body.currElectricMeter !== undefined ? Number(req.body.currElectricMeter) : (current.currElectricMeter || 0);
  if (currWaterMeter < prevWaterMeter || currElectricMeter < prevElectricMeter) {
    return res.status(400).json({ error: 'เลขมิเตอร์เดือนนี้ต้องไม่น้อยกว่าเลขมิเตอร์เดือนก่อน' });
  }

  const other = req.body.other !== undefined ? Number(req.body.other) : current.other;
  const dueDate = req.body.dueDate || current.dueDate;
  const waterUnits = currWaterMeter - prevWaterMeter;
  const electricUnits = currElectricMeter - prevElectricMeter;
  const water = waterUnits * settings.waterRate;
  const electric = electricUnits * settings.electricRate;
  const total = current.rent + water + electric + other;
  await db.collection('payments').updateOne({ id: req.params.id }, {
    $set: {
      prevWaterMeter, currWaterMeter, prevElectricMeter, currElectricMeter,
      waterUnits, electricUnits, water, electric, other, total, dueDate
    }
  });
  const payment = await db.collection('payments').findOne({ id: req.params.id }, noId);
  res.json(await enrich(payment));
});

router.delete('/:id', async (req, res) => {
  const db = getDB();
  const payment = await db.collection('payments').findOne({ id: req.params.id }, noId);
  if (!payment) return res.status(404).json({ error: 'ไม่พบรายการนี้' });
  await moveToTrash('payment', `บิลเดือน ${payment.month}`, payment);
  await db.collection('payments').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

module.exports = router;
