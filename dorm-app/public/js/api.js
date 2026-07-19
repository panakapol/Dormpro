// api.js — ตัวช่วยเรียก Backend API แบบสั้น ๆ ใช้ร่วมกันทุกหน้า
const Api = {
  base: '/api',

  async request(method, path, body) {
    const opts = { method, headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(this.base + path, opts);
    } catch (networkErr) {
      // fetch เองล้มเหลว (ไม่ใช่ error จาก backend) แปลว่าเชื่อมต่อ backend ไม่ได้เลย
      throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจสอบว่ารัน "npm start" อยู่ และเปิดเว็บผ่าน http://localhost:3000 (ไม่ใช่เปิดไฟล์ .html โดยตรง)');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* ไม่มี body */ }
    if (!res.ok) {
      const msg = (data && data.error) || `เกิดข้อผิดพลาด (${res.status})`;
      throw new Error(msg);
    }
    return data;
  },

  get(path) { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body) { return this.request('PUT', path, body); },
  del(path) { return this.request('DELETE', path); }
};
