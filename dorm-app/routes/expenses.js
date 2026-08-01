const express = require('express');
const router = express.Router();
const { getDB, genId, moveToTrash } = require('../db');

const noId = { projection: { _id: 0 } };

// GET /api/expenses?month=YYYY-MM&category=repair|utility|other&roomId=...
router.get('/', async (req, res) => {
  const db = getDB();
  const { month, category, roomId } = req.query;
  const filter = {};
  if (month) filter.month = month;
  if (category) filter.category = category;
  if (roomId) filter.roomId = roomId;
  const expenses = await db.collection('expenses').find(filter, noId).toArray();
  res.json(expenses);
});

// POST /api/expenses - เพิ่มรายจ่าย (ค่าซ่อมแซม / ค่าน้ำ-ไฟที่หอพักจ่าย / อื่น ๆ)
router.post('/', async (req, res) => {
  const db = getDB();
  const { category, description, amount, month, roomId } = req.body;
  if (!category || !month || amount === undefined) {
    return res.status(400).json({ error: 'กรุณาระบุ category, month และ amount' });
  }
  if (!['repair', 'utility', 'other'].includes(category)) {
    return res.status(400).json({ error: 'ประเภทรายจ่ายไม่ถูกต้อง' });
  }
  const expense = {
    id: genId(),
    category,
    description: description || '',
    amount: Number(amount || 0),
    month,
    roomId: roomId || null,
    createdAt: new Date().toISOString()
  };
  await db.collection('expenses').insertOne(expense);
  const { _id, ...clean } = expense;
  res.status(201).json(clean);
});

router.delete('/:id', async (req, res) => {
  const db = getDB();
  const expense = await db.collection('expenses').findOne({ id: req.params.id }, noId);
  if (!expense) return res.status(404).json({ error: 'ไม่พบรายการนี้' });
  const label = expense.description || (expense.category === 'repair' ? 'ค่าซ่อมแซม' : 'ค่าใช้จ่าย');
  await moveToTrash('expense', label, expense);
  await db.collection('expenses').deleteOne({ id: req.params.id });
  res.json({ success: true });
});

module.exports = router;
