const express = require('express');
const router = express.Router();
const { getDB, purgeExpiredTrash, TRASH_RETENTION_DAYS } = require('../db');

const noId = { projection: { _id: 0 } };

function daysLeft(deletedAt) {
  const ageMs = Date.now() - new Date(deletedAt).getTime();
  const left = TRASH_RETENTION_DAYS - ageMs / (24 * 60 * 60 * 1000);
  return Math.max(0, Math.ceil(left));
}

router.get('/', async (req, res) => {
  await purgeExpiredTrash();
  const items = await getDB().collection('trash').find({}, noId).toArray();
  const withDays = items.map((t) => ({ ...t, daysLeft: daysLeft(t.deletedAt) }));
  withDays.sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));
  res.json(withDays);
});

router.post('/:id/restore', async (req, res) => {
  await purgeExpiredTrash();
  const db = getDB();
  const item = await db.collection('trash').findOne({ id: req.params.id });
  if (!item) return res.status(404).json({ error: 'ไม่พบรายการนี้ในถังขยะ (อาจถูกลบถาวรไปแล้ว)' });

  const { type, data } = item;

  if (type === 'floor') {
    await db.collection('floors').insertOne(data);
  } else if (type === 'room') {
    await db.collection('rooms').insertOne(data);
  } else if (type === 'tenant') {
    const room = await db.collection('rooms').findOne({ id: data.roomId });
    if (room && room.status === 'vacant') {
      await db.collection('tenants').insertOne({ ...data, status: 'active' });
      await db.collection('rooms').updateOne({ id: data.roomId }, { $set: { status: 'occupied' } });
    } else {
      await db.collection('tenants').insertOne({ ...data, status: 'moved_out' });
    }
  } else if (type === 'payment') {
    await db.collection('payments').insertOne(data);
  } else if (type === 'expense') {
    await db.collection('expenses').insertOne(data);
  } else if (type === 'full_backup') {
    // กู้คืนข้อมูลทั้งหมด: ล้างข้อมูลปัจจุบันแล้วแทนที่ด้วยข้อมูลชุดก่อนล้างระบบ
    await db.collection('floors').deleteMany({});
    await db.collection('rooms').deleteMany({});
    await db.collection('tenants').deleteMany({});
    await db.collection('payments').deleteMany({});
    await db.collection('expenses').deleteMany({});

    if (data.floors && data.floors.length) await db.collection('floors').insertMany(data.floors);
    if (data.rooms && data.rooms.length) await db.collection('rooms').insertMany(data.rooms);
    if (data.tenants && data.tenants.length) await db.collection('tenants').insertMany(data.tenants);
    if (data.payments && data.payments.length) await db.collection('payments').insertMany(data.payments);
    if (data.expenses && data.expenses.length) await db.collection('expenses').insertMany(data.expenses);
    if (data.settings) await db.collection('settings').updateOne({ key: 'main' }, { $set: data.settings }, { upsert: true });

    await db.collection('trash').deleteOne({ id: req.params.id });
    return res.json({ success: true, fullRestore: true });
  } else {
    return res.status(400).json({ error: 'ไม่รู้จักประเภทข้อมูลนี้' });
  }

  await db.collection('trash').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

router.delete('/:id', async (req, res) => {
  await getDB().collection('trash').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

module.exports = router;
