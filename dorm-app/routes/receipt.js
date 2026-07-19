const express = require('express');
const router = express.Router();
const { getDB } = require('../db');

function daysBetween(a, b) { return Math.floor((new Date(b) - new Date(a)) / (24 * 60 * 60 * 1000)); }

router.get('/:paymentId', async (req, res) => {
  const db = getDB();
  const payment = await db.collection('payments').findOne({ id: req.params.paymentId }, { projection: { _id: 0 } });
  if (!payment) return res.status(404).json({ error: 'ไม่พบรายการชำระเงินนี้' });

  const tenant = await db.collection('tenants').findOne({ id: payment.tenantId }, { projection: { _id: 0 } });
  const room = tenant ? await db.collection('rooms').findOne({ id: tenant.roomId }, { projection: { _id: 0 } }) : null;
  const floor = room ? await db.collection('floors').findOne({ id: room.floorId }, { projection: { _id: 0 } }) : null;
  const settings = await db.collection('settings').findOne({ key: 'main' });

  const today = new Date().toISOString().slice(0, 10);
  let status, lateDays, lateFee;
  if (payment.paidDate) {
    lateDays = Math.max(0, daysBetween(payment.dueDate, payment.paidDate) - settings.graceDays);
    lateFee = lateDays > 0 ? lateDays * settings.lateFeePerDay : 0;
    status = 'paid';
  } else {
    const raw = daysBetween(payment.dueDate, today);
    lateDays = raw > settings.graceDays ? raw - settings.graceDays : 0;
    lateFee = lateDays * settings.lateFeePerDay;
    status = lateDays > 0 ? 'overdue' : 'unpaid';
  }

  res.json({
    dorm: { name: settings.dormName, address: settings.address },
    tenant: tenant ? { name: tenant.name, phone: tenant.phone } : null,
    room: room ? { roomNumber: room.roomNumber } : null,
    floor: floor ? { name: floor.name } : null,
    payment: { ...payment, status, lateDays, lateFee, grandTotal: payment.total + lateFee },
    issuedAt: today
  });
});

module.exports = router;
