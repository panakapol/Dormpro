const express = require('express');
const router = express.Router();
const { getDB, genId, moveToTrash } = require('../db');

const noId = { projection: { _id: 0 } };

function addMonths(dateStr, months) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + Number(months));
  return d.toISOString().slice(0, 10);
}

router.get('/', async (req, res) => {
  const db = getDB();
  const { status, roomId, q } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (roomId) filter.roomId = roomId;
  if (q) filter.$or = [{ name: { $regex: q, $options: 'i' } }, { phone: { $regex: q, $options: 'i' } }];

  let tenants = await db.collection('tenants').find(filter, noId).toArray();
  const rooms = await db.collection('rooms').find({}, noId).toArray();
  const floors = await db.collection('floors').find({}, noId).toArray();

  tenants = tenants.map((t) => {
    const room = rooms.find((r) => r.id === t.roomId);
    const floor = room ? floors.find((f) => f.id === room.floorId) : null;
    return { ...t, room: room || null, floor: floor || null };
  });
  res.json(tenants);
});

router.get('/:id', async (req, res) => {
  const tenant = await getDB().collection('tenants').findOne({ id: req.params.id }, noId);
  if (!tenant) return res.status(404).json({ error: 'ไม่พบผู้เช่ารายนี้' });
  res.json(tenant);
});

router.post('/', async (req, res) => {
  const db = getDB();
  const { roomId, name, phone, contractMonths, startDate, note, deposit } = req.body;
  if (!roomId || !name || !contractMonths || !startDate) {
    return res.status(400).json({ error: 'กรุณาระบุ roomId, name, contractMonths และ startDate' });
  }
  if (![6, 12].includes(Number(contractMonths))) {
    return res.status(400).json({ error: 'สัญญาเช่ารองรับเฉพาะ 6 หรือ 12 เดือน' });
  }
  const room = await db.collection('rooms').findOne({ id: roomId });
  if (!room) return res.status(404).json({ error: 'ไม่พบห้องนี้' });
  if (room.status === 'occupied') return res.status(400).json({ error: 'ห้องนี้มีผู้เช่าอยู่แล้ว' });

  const tenant = {
    id: genId(),
    roomId,
    name,
    phone: phone || '',
    note: note || '',
    contractMonths: Number(contractMonths),
    startDate,
    endDate: addMonths(startDate, contractMonths),
    rentAtSigning: room.rent,
    deposit: Number(deposit || 0),
    status: 'active',
    createdAt: new Date().toISOString()
  };
  await db.collection('tenants').insertOne(tenant);
  await db.collection('rooms').updateOne({ id: roomId }, { $set: { status: 'occupied' } });
  const { _id, ...clean } = tenant;
  res.status(201).json(clean);
});

router.put('/:id', async (req, res) => {
  const db = getDB();
  const existing = await db.collection('tenants').findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'ไม่พบผู้เช่ารายนี้' });
  const { name, phone, note, contractMonths, startDate, deposit } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (phone !== undefined) updates.phone = phone;
  if (note !== undefined) updates.note = note;
  if (contractMonths !== undefined) updates.contractMonths = Number(contractMonths);
  if (startDate !== undefined) updates.startDate = startDate;
  if (deposit !== undefined) updates.deposit = Number(deposit);
  if (updates.contractMonths || updates.startDate) {
    const base = updates.startDate || existing.startDate;
    const months = updates.contractMonths || existing.contractMonths;
    updates.endDate = addMonths(base, months);
  }
  await db.collection('tenants').updateOne({ id: req.params.id }, { $set: updates });
  const tenant = await db.collection('tenants').findOne({ id: req.params.id }, noId);
  res.json(tenant);
});

router.post('/:id/move-out', async (req, res) => {
  const db = getDB();
  const tenant = await db.collection('tenants').findOne({ id: req.params.id });
  if (!tenant) return res.status(404).json({ error: 'ไม่พบผู้เช่ารายนี้' });

  const deposit = tenant.deposit || 0;
  const deductionAmount = Math.min(deposit, Math.max(0, Number(req.body.deductionAmount || 0)));
  const deductionNote = (req.body.deductionNote || '').toString().trim().slice(0, 300);
  const refundAmount = req.body.refundAmount !== undefined
    ? Math.max(0, Number(req.body.refundAmount))
    : Math.max(0, deposit - deductionAmount);

  await db.collection('tenants').updateOne({ id: req.params.id }, {
    $set: {
      status: 'moved_out',
      movedOutAt: new Date().toISOString(),
      depositDeduction: deductionAmount,
      depositDeductionNote: deductionNote,
      depositRefund: refundAmount
    }
  });
  await db.collection('rooms').updateOne({ id: tenant.roomId }, { $set: { status: 'vacant' } });

  // บันทึกเงินมัดจำที่คืนเป็นรายจ่าย เพื่อให้ไปโผล่ในหน้าสรุปยอดรายเดือน (รายรับ-รายจ่าย)
  if (refundAmount > 0) {
    const month = new Date().toISOString().slice(0, 7);
    const description = `คืนเงินมัดจำ - ${tenant.name}` + (deductionNote ? ` (หัก: ${deductionNote})` : '');
    await db.collection('expenses').insertOne({
      id: genId(),
      category: 'other',
      description,
      amount: refundAmount,
      month,
      roomId: tenant.roomId,
      createdAt: new Date().toISOString()
    });
  }

  res.json({ success: true, deposit, deductionAmount, deductionNote, refundAmount });
});

router.delete('/:id', async (req, res) => {
  const db = getDB();
  const tenant = await db.collection('tenants').findOne({ id: req.params.id }, noId);
  if (!tenant) return res.status(404).json({ error: 'ไม่พบผู้เช่ารายนี้' });
  if (tenant.status === 'active') {
    await db.collection('rooms').updateOne({ id: tenant.roomId }, { $set: { status: 'vacant' } });
  }
  await moveToTrash('tenant', tenant.name, tenant);
  await db.collection('tenants').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

module.exports = router;
