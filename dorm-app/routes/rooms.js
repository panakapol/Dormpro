const express = require('express');
const router = express.Router();
const { getDB, genId, moveToTrash } = require('../db');

const noId = { projection: { _id: 0 } };

// ---------- FLOORS ----------

router.get('/floors', async (req, res) => {
  const floors = await getDB().collection('floors').find({}, noId).toArray();
  res.json(floors);
});

router.post('/floors', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'กรุณาระบุชื่อชั้น' });
  const floor = { id: genId(), name };
  await getDB().collection('floors').insertOne(floor);
  const { _id, ...clean } = floor;
  res.status(201).json(clean);
});

router.put('/floors/:id', async (req, res) => {
  const db = getDB();
  const floor = await db.collection('floors').findOne({ id: req.params.id });
  if (!floor) return res.status(404).json({ error: 'ไม่พบชั้นนี้' });
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'กรุณาระบุชื่อชั้น' });
  await db.collection('floors').updateOne({ id: req.params.id }, { $set: { name } });
  const updated = await db.collection('floors').findOne({ id: req.params.id }, noId);
  res.json(updated);
});

router.delete('/floors/:id', async (req, res) => {
  const db = getDB();
  const floor = await db.collection('floors').findOne({ id: req.params.id }, noId);
  if (!floor) return res.status(404).json({ error: 'ไม่พบชั้นนี้' });
  const hasRooms = await db.collection('rooms').findOne({ floorId: req.params.id });
  if (hasRooms) return res.status(400).json({ error: 'ลบไม่ได้ เพราะยังมีห้องอยู่ในชั้นนี้' });
  await moveToTrash('floor', floor.name, floor);
  await db.collection('floors').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

// ---------- ROOMS ----------

router.get('/rooms', async (req, res) => {
  const db = getDB();
  const { floorId, status, q } = req.query;
  const filter = {};
  if (floorId) filter.floorId = floorId;
  if (status) filter.status = status;
  if (q) filter.roomNumber = { $regex: q, $options: 'i' };
  const rooms = await db.collection('rooms').find(filter, noId).toArray();
  res.json(rooms);
});

router.get('/rooms/:id', async (req, res) => {
  const room = await getDB().collection('rooms').findOne({ id: req.params.id }, noId);
  if (!room) return res.status(404).json({ error: 'ไม่พบห้องนี้' });
  res.json(room);
});

router.post('/rooms', async (req, res) => {
  const { floorId, roomNumber, rent, roomType, bedType } = req.body;
  if (!floorId || !roomNumber || rent === undefined) {
    return res.status(400).json({ error: 'กรุณาระบุ floorId, roomNumber และ rent' });
  }
  const room = {
    id: genId(), floorId, roomNumber, rent: Number(rent), status: 'vacant',
    roomType: roomType === 'fan' ? 'fan' : 'air',
    bedType: bedType === 'double' ? 'double' : 'single'
  };
  await getDB().collection('rooms').insertOne(room);
  const { _id, ...clean } = room;
  res.status(201).json(clean);
});

router.put('/rooms/:id', async (req, res) => {
  const db = getDB();
  const existing = await db.collection('rooms').findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'ไม่พบห้องนี้' });
  const { roomNumber, rent, floorId, roomType, bedType } = req.body;
  const updates = {};
  if (roomNumber !== undefined) updates.roomNumber = roomNumber;
  if (rent !== undefined) updates.rent = Number(rent);
  if (floorId !== undefined) updates.floorId = floorId;
  if (roomType !== undefined) updates.roomType = roomType === 'fan' ? 'fan' : 'air';
  if (bedType !== undefined) updates.bedType = bedType === 'double' ? 'double' : 'single';
  await db.collection('rooms').updateOne({ id: req.params.id }, { $set: updates });
  const room = await db.collection('rooms').findOne({ id: req.params.id }, noId);
  res.json(room);
});

// PUT /api/rooms/:id/status - ใช้สำหรับ "แจ้งซ่อม" (ว่าง -> ชำรุด) และ "ซ่อมเสร็จแล้ว" (ชำรุด -> ว่าง)
// (การเปลี่ยนเป็น "occupied" ทำผ่านการรับผู้เช่าเข้าอยู่เท่านั้น ไม่ใช้ endpoint นี้)
router.put('/rooms/:id/status', async (req, res) => {
  const db = getDB();
  const room = await db.collection('rooms').findOne({ id: req.params.id });
  if (!room) return res.status(404).json({ error: 'ไม่พบห้องนี้' });
  const { status } = req.body;
  if (!['vacant', 'damaged'].includes(status)) {
    return res.status(400).json({ error: 'สถานะไม่ถูกต้อง' });
  }
  if (room.status === 'occupied') {
    return res.status(400).json({ error: 'ห้องนี้มีผู้เช่าอยู่ ต้องให้ผู้เช่าย้ายออกก่อน' });
  }
  await db.collection('rooms').updateOne({ id: req.params.id }, { $set: { status } });
  const updated = await db.collection('rooms').findOne({ id: req.params.id }, noId);
  res.json(updated);
});

router.delete('/rooms/:id', async (req, res) => {
  const db = getDB();
  const room = await db.collection('rooms').findOne({ id: req.params.id }, noId);
  if (!room) return res.status(404).json({ error: 'ไม่พบห้องนี้' });
  const hasTenant = await db.collection('tenants').findOne({ roomId: req.params.id, status: 'active' });
  if (hasTenant) return res.status(400).json({ error: 'ลบไม่ได้ เพราะยังมีผู้เช่าอยู่ในห้องนี้' });
  await moveToTrash('room', `ห้อง ${room.roomNumber}`, room);
  await db.collection('rooms').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

module.exports = router;
