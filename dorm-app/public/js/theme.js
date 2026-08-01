// theme.js — จัดการโหมดมืด/สว่างของทั้งระบบ (ค่าเริ่มต้นคือโหมดมืด)
// การอ่านค่าธีมและตั้ง data-theme บน <html> ทำที่สคริปต์ inline ในหัวไฟล์ .html ทุกหน้า
// (ก่อนโหลด styles.css) เพื่อไม่ให้จอกระพริบสีตอนโหลดหน้า ไฟล์นี้มีไว้สำหรับหน้า "ตั้งค่า"
// ที่มีสวิตช์ให้กดสลับโหมดจริง

const THEME_KEY = 'dormpro-theme';

function getTheme() {
  try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; }
  catch (e) { return 'dark'; }
}

function setTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* เงียบไว้ */ }
}

// เรียกในหน้า "ตั้งค่า" เพื่อผูกสวิตช์เข้ากับฟังก์ชันสลับธีม
function initThemeSwitch(switchElId) {
  const el = document.getElementById(switchElId);
  if (!el) return;
  const sync = () => {
    const isLight = getTheme() === 'light';
    el.classList.toggle('is-light', isLight);
    el.setAttribute('aria-checked', String(isLight));
    const knob = el.querySelector('.knob');
    if (knob) knob.textContent = isLight ? '☀️' : '🌙';
  };
  el.onclick = () => {
    setTheme(getTheme() === 'light' ? 'dark' : 'light');
    sync();
    toast(getTheme() === 'light' ? 'เปลี่ยนเป็นโหมดสว่างแล้ว' : 'เปลี่ยนเป็นโหมดมืดแล้ว');
  };
  el.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
  };
  sync();
}
