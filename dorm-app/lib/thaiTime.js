// lib/thaiTime.js
// Server (เช่น Render) มักตั้งเวลาเครื่องเป็น UTC ไม่ใช่เวลาไทย ถ้าใช้ new Date() ตรง ๆ
// จะได้วัน/เวลาไม่ตรงกับความเป็นจริงในไทย ฟังก์ชันนี้บังคับอ่านเวลาโซน Asia/Bangkok เสมอ
// ไม่ว่าเครื่อง server จะตั้งโซนเวลาอะไรไว้ก็ตาม

function thaiNow() {
  const now = new Date();
  // en-CA ให้ format YYYY-MM-DD ตรงกับที่ระบบเก็บ startDate/endDate อยู่แล้ว
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);
  // en-GB + hour12:false ให้ format HH:mm แบบ 24 ชม.
  const timeStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(now);
  return { dateStr, timeStr };
}

module.exports = { thaiNow };
