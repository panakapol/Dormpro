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

router.get('/:id', async (req, res) => {
  const payment = await getDB().collection('payments').findOne({ id: req.params.id }, noId);
  if (!payment) return res.status(404).json({ error: 'ไม่พบรายการนี้' });
  res.json(await enrich(payment));
});

router.post('/', async (req, res) => {
  const db = getDB();
  const { tenantId, month, waterUnits, electricUnits, other, dueDate } = req.body;
  if (!tenantId || !month || !dueDate) {
    return res.status(400).json({ error: 'กรุณาระบุ tenantId, month และ dueDate' });
  }
  const tenant = await db.collection('tenants').findOne({ id: tenantId });
  if (!tenant) return res.status(404).json({ error: 'ไม่พบผู้เช่ารายนี้' });
  const settings = await db.collection('settings').findOne({ key: 'main' });

  const rent = tenant.rentAtSigning;
  const water = Number(waterUnits || 0) * settings.waterRate;
  const electric = Number(electricUnits || 0) * settings.electricRate;
  const otherAmt = Number(other || 0);
  const total = rent + water + electric + otherAmt;

  const payment = {
    id: genId(), tenantId, month, rent,
    waterUnits: Number(waterUnits || 0), electricUnits: Number(electricUnits || 0),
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
  const waterUnits = req.body.waterUnits !== undefined ? Number(req.body.waterUnits) : current.waterUnits;
  const electricUnits = req.body.electricUnits !== undefined ? Number(req.body.electricUnits) : current.electricUnits;
  const other = req.body.other !== undefined ? Number(req.body.other) : current.other;
  const dueDate = req.body.dueDate || current.dueDate;
  const water = waterUnits * settings.waterRate;
  const electric = electricUnits * settings.electricRate;
  const total = current.rent + water + electric + other;
  await db.collection('payments').updateOne({ id: req.params.id }, { $set: { waterUnits, electricUnits, water, electric, other, total, dueDate } });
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
