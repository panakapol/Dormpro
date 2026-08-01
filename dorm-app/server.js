const express = require('express');
const cors = require('cors');
const path = require('path');
const { connectDB } = require('./db');
const { checkAndSendScheduled } = require('./lib/contractAlerts');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/settings', require('./routes/settings'));
app.use('/api', require('./routes/rooms'));       // /api/floors, /api/rooms
app.use('/api/tenants', require('./routes/tenants'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/receipt', require('./routes/receipt'));
app.use('/api/trash', require('./routes/trash'));
app.use('/api/system', require('./routes/system'));
app.use('/api/feedback', require('./routes/feedback'));

// เผื่อเรียกหน้าที่ไม่มีจริง ให้กลับไปหน้าแรกแทน 404 ว่างเปล่า (ยกเว้น /api/*)
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'), (err) => {
    if (err) next();
  });
});

const PORT = process.env.PORT || 3000;

async function start() {
  await connectDB(); // ต่อ MongoDB ก่อนเปิดรับ request เสมอ กันข้อมูลไม่พร้อมตอนเริ่มเซิร์ฟเวอร์
  setInterval(() => { checkAndSendScheduled(); }, 60 * 1000);
  app.listen(PORT, () => console.log(`🏠 Dorm Manager server running at http://localhost:${PORT}`));
}

if (require.main === module) {
  start().catch((err) => {
    console.error('❌ เริ่มเซิร์ฟเวอร์ไม่สำเร็จ:', err.message);
    process.exit(1);
  });
}

module.exports = app;
